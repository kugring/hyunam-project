import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import {
  CafeAccountType,
  CafeLedgerTransactionType,
  PointChargeRequestStatus,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import { LedgerPostingService } from '../ledger';
import {
  PointChargeConflictError,
  PointChargeInputError,
  PointChargePermissionError,
  PointChargeUnavailableError,
} from './point-charge.errors';

const FIVE_MINUTES_MS = 5 * 60 * 1_000;
const MIN_CHARGE_AMOUNT = 1_000n;
const MAX_CHARGE_AMOUNT = 1_000_000n;
const CHARGE_UNIT = 100n;
const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;

export interface CreatePointChargeRequestInput {
  cafeAccountId: bigint;
  amount: bigint;
  requestedByUserId: bigint;
  idempotencyKey: string;
  note?: string;
  occurredAt?: Date;
}

export interface ResolvePointChargeRequestInput {
  requestId: bigint;
  action: 'COMPLETE' | 'CANCEL';
  actorUserId: bigint;
  idempotencyKey: string;
}

export interface DirectPointChargeInput {
  cafeAccountId: bigint;
  amount: bigint;
  actorUserId: bigint;
  idempotencyKey: string;
  note?: string;
  occurredAt?: Date;
}

export interface PointChargeRequestResult {
  requestId: bigint;
  cafeAccountId: bigint;
  amount: bigint;
  status: PointChargeRequestStatus;
  expiresAt: Date;
  ledgerTransactionId: bigint | null;
  replayed: boolean;
}

export interface DirectPointChargeResult {
  cafeAccountId: bigint;
  ledgerTransactionId: bigint;
  walletId: bigint;
  balance: bigint;
  version: bigint;
  replayed: boolean;
}

interface RequestCommand {
  cafeAccountId: bigint;
  amount: bigint;
  requestedByUserId: bigint;
  idempotencyKey: string;
  fingerprint: string;
  note: string | null;
  occurredAt: Date;
}

interface ResolutionCommand {
  requestId: bigint;
  action: 'COMPLETE' | 'CANCEL';
  actorUserId: bigint;
  idempotencyKey: string;
  fingerprint: string;
}

interface DirectCommand {
  cafeAccountId: bigint;
  amount: bigint;
  actorUserId: bigint;
  idempotencyKey: string;
  note: string | null;
  occurredAt: Date;
}

interface WaitingRequest {
  id: bigint;
  cafe_account_id: bigint;
  amount: bigint;
  requested_by_user_id: bigint | null;
  expires_at: Date;
  note: string | null;
}

@Injectable()
export class PointChargeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerPostingService,
  ) {}

  async createRequest(input: CreatePointChargeRequestInput): Promise<PointChargeRequestResult> {
    const command = this.requestCommand(input);
    const replay = await this.findCreateReplay(
      command.idempotencyKey,
      command.fingerprint,
      this.prisma,
    );
    if (replay !== null) return replay;

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const transactionReplay = await this.findCreateReplay(
            command.idempotencyKey,
            command.fingerprint,
            transaction,
          );
          if (transactionReplay !== null) return transactionReplay;

          await this.requireOwnedPersonalAccount(
            transaction,
            command.cafeAccountId,
            command.requestedByUserId,
          );
          const expiresAt = new Date(command.occurredAt.getTime() + FIVE_MINUTES_MS);
          const request = await transaction.pointChargeRequest.create({
            data: {
              cafe_account_id: command.cafeAccountId,
              amount: command.amount,
              status: PointChargeRequestStatus.WAITING,
              requested_by_user_id: command.requestedByUserId,
              resolved_by_user_id: null,
              expires_at: expiresAt,
              resolved_at: null,
              idempotency_key: command.idempotencyKey,
              idempotency_fingerprint: command.fingerprint,
              resolution_idempotency_key: null,
              resolution_idempotency_fingerprint: null,
              ledger_transaction_id: null,
              note: command.note,
            },
            select: { id: true },
          });
          await Promise.all([
            transaction.auditLog.create({
              data: {
                actor_user_id: command.requestedByUserId,
                action: 'POINT_CHARGE_REQUEST_CREATED',
                target_type: 'POINT_CHARGE_REQUEST',
                target_id: request.id,
                metadata: {
                  cafeAccountId: command.cafeAccountId.toString(),
                  amount: command.amount.toString(),
                },
                occurred_at: command.occurredAt,
              },
            }),
            transaction.outboxEvent.create({
              data: {
                aggregate_type: 'POINT_CHARGE_REQUEST',
                aggregate_id: request.id,
                event_type: 'POINT_CHARGE_REQUEST_CREATED',
                payload: {
                  requestId: request.id.toString(),
                  cafeAccountId: command.cafeAccountId.toString(),
                  amount: command.amount.toString(),
                  expiresAt: expiresAt.toISOString(),
                },
              },
            }),
          ]);
          return {
            requestId: request.id,
            cafeAccountId: command.cafeAccountId,
            amount: command.amount,
            status: PointChargeRequestStatus.WAITING,
            expiresAt,
            ledgerTransactionId: null,
            replayed: false,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      return this.handleCreateError(error, command);
    }
  }

  async resolveRequest(input: ResolvePointChargeRequestInput): Promise<PointChargeRequestResult> {
    const command = this.resolutionCommand(input);
    const replay = await this.findResolutionReplay(
      command.idempotencyKey,
      command.fingerprint,
      this.prisma,
    );
    if (replay !== null) return replay;

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const transactionReplay = await this.findResolutionReplay(
            command.idempotencyKey,
            command.fingerprint,
            transaction,
          );
          if (transactionReplay !== null) return transactionReplay;

          const request = await transaction.pointChargeRequest.findFirst({
            where: {
              id: command.requestId,
              status: PointChargeRequestStatus.WAITING,
              deleted_at: null,
            },
            select: {
              id: true,
              cafe_account_id: true,
              amount: true,
              requested_by_user_id: true,
              expires_at: true,
              note: true,
            },
          });
          if (request === null) {
            throw new PointChargeConflictError('활성 WAITING 충전 요청이 없습니다.');
          }
          const keeperCafeAccountId = await this.authorizeResolution(transaction, command, request);
          const now = await this.databaseNow(transaction);
          if (now >= request.expires_at) {
            await this.finishRequest(
              transaction,
              request,
              PointChargeRequestStatus.EXPIRED,
              command,
              now,
              null,
            );
            return this.requestResult(request, PointChargeRequestStatus.EXPIRED, null, false);
          }
          if (command.action === 'CANCEL') {
            await this.finishRequest(
              transaction,
              request,
              PointChargeRequestStatus.CANCELLED,
              command,
              now,
              null,
            );
            return this.requestResult(request, PointChargeRequestStatus.CANCELLED, null, false);
          }
          if (keeperCafeAccountId === null) {
            throw new PointChargePermissionError('충전 완료 keeper 계정이 필요합니다.');
          }

          this.amount(request.amount);
          const target = await this.requireTargetWallet(transaction, request.cafe_account_id, true);
          const ledger = await this.ledger.postInTransaction(
            {
              walletId: target.walletId,
              transactionType: CafeLedgerTransactionType.POINT_CHARGE,
              walletDelta: request.amount,
              sourceType: 'POINT_CHARGE_REQUEST',
              sourceId: request.id,
              idempotencyKey: command.idempotencyKey,
              actorUserId: command.actorUserId,
              actorCafeAccountId: keeperCafeAccountId,
              metadata: {
                mode: 'REQUEST',
                point_charge_request_id: request.id.toString(),
                target_cafe_account_id: request.cafe_account_id.toString(),
                note: request.note,
              },
              occurredAt: now,
            },
            transaction,
          );
          await this.finishRequest(
            transaction,
            request,
            PointChargeRequestStatus.COMPLETED,
            command,
            now,
            ledger.ledgerTransactionId,
          );
          return this.requestResult(
            request,
            PointChargeRequestStatus.COMPLETED,
            ledger.ledgerTransactionId,
            false,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (this.isPrisma(error, 'P2002')) {
        const committed = await this.findResolutionReplay(
          command.idempotencyKey,
          command.fingerprint,
          this.prisma,
        );
        if (committed !== null) return committed;
        throw new PointChargeConflictError('충전 요청 해결 고유성 충돌입니다.');
      }
      if (this.isPrisma(error, 'P2034')) {
        throw new PointChargeConflictError('충전 요청 해결 직렬화 경쟁입니다.');
      }
      throw error;
    }
  }

  async expireWaiting(limit = 100): Promise<number> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
      throw new PointChargeInputError('만료 처리 개수는 1~500이어야 합니다.');
    }
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const now = await this.databaseNow(transaction);
          const requests = await transaction.pointChargeRequest.findMany({
            where: {
              status: PointChargeRequestStatus.WAITING,
              expires_at: { lte: now },
              deleted_at: null,
            },
            orderBy: [{ expires_at: 'asc' }, { id: 'asc' }],
            take: limit,
            select: {
              id: true,
              cafe_account_id: true,
              amount: true,
              requested_by_user_id: true,
              expires_at: true,
              note: true,
            },
          });
          for (const request of requests) {
            const command: ResolutionCommand = {
              requestId: request.id,
              action: 'CANCEL',
              actorUserId: 0n,
              idempotencyKey:
                'point-charge-expire:' + request.id + ':' + request.expires_at.getTime(),
              fingerprint: this.hash({
                action: 'EXPIRE',
                requestId: request.id.toString(),
                expiresAt: request.expires_at.toISOString(),
              }),
            };
            await this.finishRequest(
              transaction,
              request,
              PointChargeRequestStatus.EXPIRED,
              command,
              now,
              null,
              false,
            );
          }
          return requests.length;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof PointChargeConflictError) throw error;
      if (this.isPrisma(error, 'P2002') || this.isPrisma(error, 'P2034')) {
        throw new PointChargeConflictError('충전 요청 만료 worker 경쟁입니다.');
      }
      throw error;
    }
  }

  async directCharge(input: DirectPointChargeInput): Promise<DirectPointChargeResult> {
    const command = this.directCommand(input);
    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const keeperCafeAccountId = await this.requireKeeper(transaction, command.actorUserId);
          const target = await this.requireTargetWallet(transaction, command.cafeAccountId, false);
          const result = await this.ledger.postInTransaction(
            {
              walletId: target.walletId,
              transactionType: CafeLedgerTransactionType.POINT_CHARGE,
              walletDelta: command.amount,
              sourceType: 'DIRECT_POINT_CHARGE',
              sourceId: command.cafeAccountId,
              idempotencyKey: command.idempotencyKey,
              actorUserId: command.actorUserId,
              actorCafeAccountId: keeperCafeAccountId,
              metadata: {
                mode: 'DIRECT',
                target_cafe_account_id: command.cafeAccountId.toString(),
                note: command.note,
              },
              occurredAt: command.occurredAt,
            },
            transaction,
          );
          if (!result.replayed) {
            await Promise.all([
              transaction.auditLog.create({
                data: {
                  actor_user_id: command.actorUserId,
                  action: 'POINT_DIRECT_CHARGE',
                  target_type: 'CAFE_ACCOUNT',
                  target_id: command.cafeAccountId,
                  metadata: {
                    amount: command.amount.toString(),
                    ledgerTransactionId: result.ledgerTransactionId.toString(),
                    note: command.note,
                  },
                  occurred_at: command.occurredAt,
                },
              }),
              transaction.outboxEvent.create({
                data: {
                  aggregate_type: 'CAFE_ACCOUNT',
                  aggregate_id: command.cafeAccountId,
                  event_type: 'POINT_DIRECT_CHARGE_COMPLETED',
                  payload: {
                    cafeAccountId: command.cafeAccountId.toString(),
                    amount: command.amount.toString(),
                    ledgerTransactionId: result.ledgerTransactionId.toString(),
                    occurredAt: command.occurredAt.toISOString(),
                  },
                },
              }),
            ]);
          }
          return { cafeAccountId: command.cafeAccountId, ...result };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (this.isPrisma(error, 'P2002') || this.isPrisma(error, 'P2034')) {
        throw new PointChargeConflictError('직접 충전 transaction 경쟁입니다.');
      }
      throw error;
    }
  }

  private async finishRequest(
    transaction: Prisma.TransactionClient,
    request: WaitingRequest,
    status: PointChargeRequestStatus,
    command: ResolutionCommand,
    now: Date,
    ledgerTransactionId: bigint | null,
    recordActor = true,
  ) {
    const actorUserId = recordActor ? command.actorUserId : null;
    const updated = await transaction.pointChargeRequest.updateMany({
      where: {
        id: request.id,
        status: PointChargeRequestStatus.WAITING,
        deleted_at: null,
      },
      data: {
        status,
        resolved_by_user_id: actorUserId,
        resolved_at: now,
        resolution_idempotency_key: command.idempotencyKey,
        resolution_idempotency_fingerprint: command.fingerprint,
        ledger_transaction_id: ledgerTransactionId,
      },
    });
    if (updated.count !== 1) {
      throw new PointChargeConflictError('충전 요청 상태 CAS 경쟁입니다.');
    }
    const audit =
      actorUserId === null
        ? Promise.resolve(null)
        : transaction.auditLog.create({
            data: {
              actor_user_id: actorUserId,
              action: `POINT_CHARGE_REQUEST_${status}`,
              target_type: 'POINT_CHARGE_REQUEST',
              target_id: request.id,
              metadata: {
                cafeAccountId: request.cafe_account_id.toString(),
                amount: request.amount.toString(),
                ledgerTransactionId: ledgerTransactionId?.toString() ?? null,
              },
              occurred_at: now,
            },
          });
    await Promise.all([
      audit,
      transaction.outboxEvent.create({
        data: {
          aggregate_type: 'POINT_CHARGE_REQUEST',
          aggregate_id: request.id,
          event_type: 'POINT_CHARGE_REQUEST_STATUS_CHANGED',
          payload: {
            requestId: request.id.toString(),
            status,
            ledgerTransactionId: ledgerTransactionId?.toString() ?? null,
            occurredAt: now.toISOString(),
          },
        },
      }),
    ]);
  }

  private async authorizeResolution(
    transaction: Prisma.TransactionClient,
    command: ResolutionCommand,
    request: WaitingRequest,
  ): Promise<bigint | null> {
    if (
      command.action === 'CANCEL' &&
      request.requested_by_user_id !== null &&
      request.requested_by_user_id === command.actorUserId
    ) {
      const user = await transaction.user.findFirst({
        where: { id: command.actorUserId, deleted_at: null },
        select: { id: true },
      });
      if (user === null) throw new PointChargePermissionError('활성 요청 User가 필요합니다.');
      return null;
    }
    return this.requireKeeper(transaction, command.actorUserId);
  }

  private async requireKeeper(transaction: Prisma.TransactionClient, actorUserId: bigint) {
    const account = await transaction.cafeAccount.findFirst({
      where: {
        account_type: CafeAccountType.USER,
        user_id: actorUserId,
        is_keeper: true,
        deleted_at: null,
        user: { is: { id: actorUserId, deleted_at: null } },
      },
      select: { id: true },
    });
    if (account === null) throw new PointChargePermissionError('활성 keeper 계정이 필요합니다.');
    return account.id;
  }

  private async requireOwnedPersonalAccount(
    transaction: Prisma.TransactionClient,
    cafeAccountId: bigint,
    userId: bigint,
  ) {
    const account = await transaction.cafeAccount.findFirst({
      where: {
        id: cafeAccountId,
        account_type: CafeAccountType.USER,
        user_id: userId,
        pin_change_required: false,
        deleted_at: null,
        user: { is: { id: userId, deleted_at: null } },
        wallet: { is: { deleted_at: null } },
      },
      select: { id: true, wallet: { select: { id: true } } },
    });
    if (account === null || account.wallet === null) {
      throw new PointChargeUnavailableError('충전 요청 가능한 개인 CafeAccount·Wallet이 없습니다.');
    }
    return { accountId: account.id, walletId: account.wallet.id };
  }

  private async requireTargetWallet(
    transaction: Prisma.TransactionClient,
    cafeAccountId: bigint,
    requirePinChanged: boolean,
  ) {
    const account = await transaction.cafeAccount.findFirst({
      where: {
        id: cafeAccountId,
        ...(requirePinChanged
          ? {
              account_type: CafeAccountType.USER,
              pin_change_required: false,
              user: { is: { deleted_at: null } },
            }
          : {
              OR: [
                {
                  account_type: CafeAccountType.USER,
                  user: { is: { deleted_at: null } },
                },
                {
                  account_type: CafeAccountType.TEAM,
                  team: { is: { deleted_at: null } },
                },
              ],
            }),
        deleted_at: null,
        wallet: { is: { deleted_at: null } },
      },
      select: { id: true, wallet: { select: { id: true } } },
    });
    if (account === null || account.wallet === null) {
      throw new PointChargeUnavailableError('충전 가능한 활성 CafeAccount·Wallet이 없습니다.');
    }
    return { accountId: account.id, walletId: account.wallet.id };
  }

  private async findCreateReplay(
    key: string,
    fingerprint: string,
    client: PrismaService | Prisma.TransactionClient,
  ): Promise<PointChargeRequestResult | null> {
    const request = await client.pointChargeRequest.findUnique({
      where: { idempotency_key: key },
      select: {
        id: true,
        cafe_account_id: true,
        amount: true,
        status: true,
        expires_at: true,
        ledger_transaction_id: true,
        idempotency_fingerprint: true,
      },
    });
    if (request === null) return null;
    if (request.idempotency_fingerprint !== fingerprint) {
      throw new PointChargeConflictError('생성 idempotency key가 다른 command에 사용되었습니다.');
    }
    return {
      requestId: request.id,
      cafeAccountId: request.cafe_account_id,
      amount: request.amount,
      status: request.status,
      expiresAt: request.expires_at,
      ledgerTransactionId: request.ledger_transaction_id,
      replayed: true,
    };
  }

  private async findResolutionReplay(
    key: string,
    fingerprint: string,
    client: PrismaService | Prisma.TransactionClient,
  ): Promise<PointChargeRequestResult | null> {
    const request = await client.pointChargeRequest.findUnique({
      where: { resolution_idempotency_key: key },
      select: {
        id: true,
        cafe_account_id: true,
        amount: true,
        status: true,
        expires_at: true,
        ledger_transaction_id: true,
        resolution_idempotency_fingerprint: true,
      },
    });
    if (request === null) return null;
    if (request.resolution_idempotency_fingerprint !== fingerprint) {
      throw new PointChargeConflictError('해결 idempotency key가 다른 command에 사용되었습니다.');
    }
    if (
      (request.status === PointChargeRequestStatus.COMPLETED) !==
      (request.ledger_transaction_id !== null)
    ) {
      throw new PointChargeUnavailableError('충전 요청과 원장 연결이 유효하지 않습니다.');
    }
    return {
      requestId: request.id,
      cafeAccountId: request.cafe_account_id,
      amount: request.amount,
      status: request.status,
      expiresAt: request.expires_at,
      ledgerTransactionId: request.ledger_transaction_id,
      replayed: true,
    };
  }

  private requestCommand(input: CreatePointChargeRequestInput): RequestCommand {
    this.id(input.cafeAccountId, 'cafeAccountId');
    this.id(input.requestedByUserId, 'requestedByUserId');
    this.amount(input.amount);
    const idempotencyKey = this.key(input.idempotencyKey);
    const note = this.note(input.note);
    const occurredAt = this.date(input.occurredAt);
    return {
      cafeAccountId: input.cafeAccountId,
      amount: input.amount,
      requestedByUserId: input.requestedByUserId,
      idempotencyKey,
      note,
      occurredAt,
      fingerprint: this.hash({
        cafeAccountId: input.cafeAccountId.toString(),
        amount: input.amount.toString(),
        requestedByUserId: input.requestedByUserId.toString(),
        note,
      }),
    };
  }

  private resolutionCommand(input: ResolvePointChargeRequestInput): ResolutionCommand {
    this.id(input.requestId, 'requestId');
    this.id(input.actorUserId, 'actorUserId');
    if (input.action !== 'COMPLETE' && input.action !== 'CANCEL') {
      throw new PointChargeInputError('지원하지 않는 충전 요청 전이입니다.');
    }
    const idempotencyKey = this.key(input.idempotencyKey);
    return {
      requestId: input.requestId,
      action: input.action,
      actorUserId: input.actorUserId,
      idempotencyKey,
      fingerprint: this.hash({
        action: input.action,
        requestId: input.requestId.toString(),
        actorUserId: input.actorUserId.toString(),
      }),
    };
  }

  private directCommand(input: DirectPointChargeInput): DirectCommand {
    this.id(input.cafeAccountId, 'cafeAccountId');
    this.id(input.actorUserId, 'actorUserId');
    this.amount(input.amount);
    return {
      cafeAccountId: input.cafeAccountId,
      amount: input.amount,
      actorUserId: input.actorUserId,
      idempotencyKey: this.key(input.idempotencyKey),
      note: this.note(input.note),
      occurredAt: this.date(input.occurredAt),
    };
  }

  private requestResult(
    request: WaitingRequest,
    status: PointChargeRequestStatus,
    ledgerTransactionId: bigint | null,
    replayed: boolean,
  ): PointChargeRequestResult {
    return {
      requestId: request.id,
      cafeAccountId: request.cafe_account_id,
      amount: request.amount,
      status,
      expiresAt: request.expires_at,
      ledgerTransactionId,
      replayed,
    };
  }

  private async databaseNow(transaction: Prisma.TransactionClient) {
    const rows = await transaction.$queryRaw<Array<{ current_time: Date }>>(
      Prisma.sql`SELECT CURRENT_TIMESTAMP(3) AS current_time`,
    );
    const now = rows[0]?.current_time;
    if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
      throw new PointChargeUnavailableError('DB 현재 시각을 확인할 수 없습니다.');
    }
    return now;
  }

  private async handleCreateError(
    error: unknown,
    command: RequestCommand,
  ): Promise<PointChargeRequestResult> {
    if (this.isPrisma(error, 'P2002')) {
      const replay = await this.findCreateReplay(
        command.idempotencyKey,
        command.fingerprint,
        this.prisma,
      );
      if (replay !== null) return replay;
      throw new PointChargeConflictError('충전 요청 생성 고유성 충돌입니다.');
    }
    if (this.isPrisma(error, 'P2034')) {
      throw new PointChargeConflictError('충전 요청 생성 직렬화 경쟁입니다.');
    }
    throw error;
  }

  private amount(value: bigint) {
    if (
      typeof value !== 'bigint' ||
      value < MIN_CHARGE_AMOUNT ||
      value > MAX_CHARGE_AMOUNT ||
      value % CHARGE_UNIT !== 0n
    ) {
      throw new PointChargeInputError('충전 금액은 1,000~1,000,000원의 100원 단위여야 합니다.');
    }
  }

  private id(value: bigint, label: string) {
    if (typeof value !== 'bigint' || value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new PointChargeInputError(`${label}가 유효하지 않습니다.`);
    }
  }

  private key(value: string) {
    if (typeof value !== 'string') throw new PointChargeInputError('idempotencyKey가 필요합니다.');
    const key = value.trim();
    if (key.length < 1 || key.length > 120) {
      throw new PointChargeInputError('idempotencyKey 길이가 유효하지 않습니다.');
    }
    return key;
  }

  private note(value: string | undefined) {
    if (value === undefined) return null;
    if (typeof value !== 'string') throw new PointChargeInputError('note가 유효하지 않습니다.');
    const note = value.trim();
    if (note.length > 500) throw new PointChargeInputError('note는 500자 이하여야 합니다.');
    return note || null;
  }

  private date(value?: Date) {
    const date = value ?? new Date();
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      throw new PointChargeInputError('시각이 유효하지 않습니다.');
    }
    return date;
  }

  private hash(value: unknown) {
    return createHash('sha256').update(JSON.stringify(value)).digest('hex');
  }

  private isPrisma(error: unknown, code: string) {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
  }
}
