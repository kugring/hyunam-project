import { createHash } from 'node:crypto';

import { Injectable } from '@nestjs/common';
import {
  CafeLedgerAccountType,
  CafeLedgerTransactionType,
  LedgerEntryDirection,
  Prisma,
} from '@prisma/client';

import { PrismaService } from '@/common/database';

import {
  InsufficientWalletBalanceError,
  LedgerAlreadyReversedError,
  LedgerConcurrencyError,
  LedgerConflictError,
  LedgerInputError,
  LedgerNotFoundError,
  LedgerUnavailableError,
} from './ledger.errors';

const MYSQL_SIGNED_BIGINT_MAX = 9_223_372_036_854_775_807n;
const SOURCE_TYPE_PATTERN = /^[A-Z][A-Z0-9_]{0,79}$/;

export type WalletTransactionType =
  | typeof CafeLedgerTransactionType.POINT_CHARGE
  | typeof CafeLedgerTransactionType.ORDER_PAYMENT
  | typeof CafeLedgerTransactionType.ORDER_CANCELLATION
  | typeof CafeLedgerTransactionType.ORDER_REFUND
  | typeof CafeLedgerTransactionType.MANUAL_ADJUSTMENT;

export interface PostWalletTransactionInput {
  walletId: bigint;
  transactionType: WalletTransactionType;
  walletDelta: bigint;
  sourceType: string;
  sourceId: bigint;
  idempotencyKey: string;
  actorUserId?: bigint;
  actorCafeAccountId?: bigint;
  metadata?: Prisma.InputJsonObject;
  occurredAt?: Date;
}

export interface ReverseLedgerTransactionInput {
  originalTransactionId: bigint;
  idempotencyKey: string;
  actorUserId?: bigint;
  actorCafeAccountId?: bigint;
  metadata?: Prisma.InputJsonObject;
  occurredAt?: Date;
}

export interface PostedLedgerTransaction {
  ledgerTransactionId: bigint;
  walletId: bigint;
  balance: bigint;
  version: bigint;
  replayed: boolean;
}

interface NormalizedCommand {
  idempotencyKey: string;
  fingerprint: string;
  occurredAt: Date;
}

interface WalletRecord {
  id: bigint;
  balance: bigint;
  version: bigint;
  customer_ledger_account_id: bigint;
  customerLedgerAccount: {
    id: bigint;
    account_type: CafeLedgerAccountType;
    cafe_wallet_id: bigint | null;
    deleted_at: Date | null;
  };
}

interface LedgerEntryDraft {
  ledger_account_id: bigint;
  direction: LedgerEntryDirection;
  amount: bigint;
  balance_after: bigint | null;
}

const TRANSACTION_RULES: Record<
  WalletTransactionType,
  { systemAccountType: CafeLedgerAccountType; sign: 'POSITIVE' | 'NEGATIVE' | 'NON_ZERO' }
> = {
  [CafeLedgerTransactionType.POINT_CHARGE]: {
    systemAccountType: CafeLedgerAccountType.POINT_ISSUANCE,
    sign: 'POSITIVE',
  },
  [CafeLedgerTransactionType.ORDER_PAYMENT]: {
    systemAccountType: CafeLedgerAccountType.SALES_CLEARING,
    sign: 'NEGATIVE',
  },
  [CafeLedgerTransactionType.ORDER_CANCELLATION]: {
    systemAccountType: CafeLedgerAccountType.SALES_CLEARING,
    sign: 'POSITIVE',
  },
  [CafeLedgerTransactionType.ORDER_REFUND]: {
    systemAccountType: CafeLedgerAccountType.SALES_CLEARING,
    sign: 'POSITIVE',
  },
  [CafeLedgerTransactionType.MANUAL_ADJUSTMENT]: {
    systemAccountType: CafeLedgerAccountType.ADJUSTMENT,
    sign: 'NON_ZERO',
  },
};

@Injectable()
export class LedgerPostingService {
  constructor(private readonly prisma: PrismaService) {}

  async post(input: PostWalletTransactionInput): Promise<PostedLedgerTransaction> {
    const command = this.normalizePostCommand(input);
    const replay = await this.findReplay(command.idempotencyKey, command.fingerprint);
    if (replay !== null) return replay;

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const transactionReplay = await this.findReplay(
            command.idempotencyKey,
            command.fingerprint,
            transaction,
          );
          if (transactionReplay !== null) return transactionReplay;

          await this.requireActiveActors(
            transaction,
            input.actorUserId,
            input.actorCafeAccountId,
          );
          const wallet = await this.requireWallet(transaction, input.walletId);
          const rule = TRANSACTION_RULES[input.transactionType];
          const systemAccount = await transaction.cafeLedgerAccount.findFirst({
            where: { account_type: rule.systemAccountType, deleted_at: null },
            select: { id: true },
          });
          if (systemAccount === null) {
            throw new LedgerUnavailableError(
              `${rule.systemAccountType} 활성 시스템 원장 계정이 없습니다.`,
            );
          }

          const nextBalance = wallet.balance + input.walletDelta;
          if (nextBalance < 0n) {
            throw new InsufficientWalletBalanceError('지갑 잔액이 부족합니다.');
          }
          this.validateNextWalletState(wallet, nextBalance);
          const nextVersion = wallet.version + 1n;
          const amount = input.walletDelta < 0n ? -input.walletDelta : input.walletDelta;
          const customerDirection = input.walletDelta > 0n
            ? LedgerEntryDirection.CREDIT
            : LedgerEntryDirection.DEBIT;
          const entries: LedgerEntryDraft[] = [
            {
              ledger_account_id: wallet.customer_ledger_account_id,
              direction: customerDirection,
              amount,
              balance_after: nextBalance,
            },
            {
              ledger_account_id: systemAccount.id,
              direction: this.opposite(customerDirection),
              amount,
              balance_after: null,
            },
          ];
          this.assertBalanced(entries);

          const ledgerTransaction = await transaction.cafeLedgerTransaction.create({
            data: {
              transaction_type: input.transactionType,
              source_type: input.sourceType.trim(),
              source_id: input.sourceId,
              idempotency_key: command.idempotencyKey,
              reversal_of_transaction_id: null,
              actor_user_id: input.actorUserId ?? null,
              actor_cafe_account_id: input.actorCafeAccountId ?? null,
              metadata: this.commandMetadata(
                input.metadata,
                command.fingerprint,
                wallet.id,
                nextBalance,
                nextVersion,
              ),
              occurred_at: command.occurredAt,
            },
            select: { id: true },
          });
          await transaction.cafeLedgerEntry.createMany({
            data: entries.map((entry) => ({
              ledger_transaction_id: ledgerTransaction.id,
              ...entry,
            })),
          });
          await this.updateWallet(transaction, wallet, nextBalance);
          await this.writeOutbox(
            transaction,
            ledgerTransaction.id,
            wallet.id,
            nextBalance,
            input.transactionType,
            command.occurredAt,
          );
          return {
            ledgerTransactionId: ledgerTransaction.id,
            walletId: wallet.id,
            balance: nextBalance,
            version: nextVersion,
            replayed: false,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      return this.handleWriteError(error, command);
    }
  }

  async reverse(
    input: ReverseLedgerTransactionInput,
  ): Promise<PostedLedgerTransaction> {
    const command = this.normalizeReverseCommand(input);
    const replay = await this.findReplay(command.idempotencyKey, command.fingerprint);
    if (replay !== null) return replay;

    try {
      return await this.prisma.$transaction(
        async (transaction) => {
          const transactionReplay = await this.findReplay(
            command.idempotencyKey,
            command.fingerprint,
            transaction,
          );
          if (transactionReplay !== null) return transactionReplay;
          await this.requireActiveActors(
            transaction,
            input.actorUserId,
            input.actorCafeAccountId,
          );

          const original = await transaction.cafeLedgerTransaction.findFirst({
            where: {
              id: input.originalTransactionId,
              transaction_type: { not: CafeLedgerTransactionType.REVERSAL },
              deleted_at: null,
            },
            select: {
              id: true,
              entries: {
                where: { deleted_at: null },
                select: {
                  ledger_account_id: true,
                  direction: true,
                  amount: true,
                  ledgerAccount: {
                    select: { account_type: true, cafe_wallet_id: true, deleted_at: true },
                  },
                },
              },
            },
          });
          if (original === null) {
            throw new LedgerNotFoundError('역분개할 활성 원거래가 없습니다.');
          }
          const priorReversal = await transaction.cafeLedgerTransaction.findFirst({
            where: { reversal_of_transaction_id: original.id, deleted_at: null },
            select: { id: true },
          });
          if (priorReversal !== null) {
            throw new LedgerAlreadyReversedError('이미 REVERSAL이 기록된 거래입니다.');
          }
          this.assertBalanced(original.entries);
          const customerEntries = original.entries.filter(
            (entry) =>
              entry.ledgerAccount.account_type === CafeLedgerAccountType.CUSTOMER_WALLET,
          );
          if (customerEntries.length !== 1) {
            throw new LedgerUnavailableError('원거래의 CUSTOMER_WALLET 분개가 유효하지 않습니다.');
          }
          const customerEntry = customerEntries[0];
          if (
            customerEntry.ledgerAccount.deleted_at !== null ||
            customerEntry.ledgerAccount.cafe_wallet_id === null
          ) {
            throw new LedgerUnavailableError('원거래의 활성 고객 지갑 계정이 없습니다.');
          }
          const wallet = await this.requireWallet(
            transaction,
            customerEntry.ledgerAccount.cafe_wallet_id,
          );
          if (wallet.customer_ledger_account_id !== customerEntry.ledger_account_id) {
            throw new LedgerUnavailableError('원거래와 Wallet 원장 계정이 일치하지 않습니다.');
          }
          const walletDelta = customerEntry.direction === LedgerEntryDirection.CREDIT
            ? -customerEntry.amount
            : customerEntry.amount;
          const nextBalance = wallet.balance + walletDelta;
          if (nextBalance < 0n) {
            throw new InsufficientWalletBalanceError(
              'REVERSAL 후 지갑 잔액이 음수가 되므로 처리할 수 없습니다.',
            );
          }
          this.validateNextWalletState(wallet, nextBalance);
          const nextVersion = wallet.version + 1n;
          const entries: LedgerEntryDraft[] = original.entries.map((entry) => ({
            ledger_account_id: entry.ledger_account_id,
            direction: this.opposite(entry.direction),
            amount: entry.amount,
            balance_after:
              entry.ledger_account_id === customerEntry.ledger_account_id
                ? nextBalance
                : null,
          }));
          this.assertBalanced(entries);

          const reversal = await transaction.cafeLedgerTransaction.create({
            data: {
              transaction_type: CafeLedgerTransactionType.REVERSAL,
              source_type: 'CAFE_LEDGER_TRANSACTION',
              source_id: original.id,
              idempotency_key: command.idempotencyKey,
              reversal_of_transaction_id: original.id,
              actor_user_id: input.actorUserId ?? null,
              actor_cafe_account_id: input.actorCafeAccountId ?? null,
              metadata: this.commandMetadata(
                input.metadata,
                command.fingerprint,
                wallet.id,
                nextBalance,
                nextVersion,
              ),
              occurred_at: command.occurredAt,
            },
            select: { id: true },
          });
          await transaction.cafeLedgerEntry.createMany({
            data: entries.map((entry) => ({
              ledger_transaction_id: reversal.id,
              ...entry,
            })),
          });
          await this.updateWallet(transaction, wallet, nextBalance);
          await this.writeOutbox(
            transaction,
            reversal.id,
            wallet.id,
            nextBalance,
            CafeLedgerTransactionType.REVERSAL,
            command.occurredAt,
          );
          return {
            ledgerTransactionId: reversal.id,
            walletId: wallet.id,
            balance: nextBalance,
            version: nextVersion,
            replayed: false,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      return this.handleWriteError(error, command);
    }
  }

  private normalizePostCommand(input: PostWalletTransactionInput): NormalizedCommand {
    this.validateId(input.walletId, 'walletId');
    this.validateId(input.sourceId, 'sourceId');
    this.validateOptionalId(input.actorUserId, 'actorUserId');
    this.validateOptionalId(input.actorCafeAccountId, 'actorCafeAccountId');
    const rule = TRANSACTION_RULES[input.transactionType];
    if (rule === undefined) throw new LedgerInputError('지원하지 않는 원장 거래 유형입니다.');
    if (
      input.walletDelta === 0n ||
      (rule.sign === 'POSITIVE' && input.walletDelta < 0n) ||
      (rule.sign === 'NEGATIVE' && input.walletDelta > 0n)
    ) {
      throw new LedgerInputError('거래 유형과 walletDelta 방향이 일치하지 않습니다.');
    }
    this.validateMagnitude(input.walletDelta);
    const sourceType = input.sourceType.trim();
    if (!SOURCE_TYPE_PATTERN.test(sourceType)) {
      throw new LedgerInputError('sourceType은 1~80자의 대문자 식별자여야 합니다.');
    }
    const idempotencyKey = this.normalizeIdempotencyKey(input.idempotencyKey);
    const occurredAt = this.normalizeDate(input.occurredAt);
    return {
      idempotencyKey,
      occurredAt,
      fingerprint: this.fingerprint({
        kind: 'POST',
        walletId: input.walletId.toString(10),
        transactionType: input.transactionType,
        walletDelta: input.walletDelta.toString(10),
        sourceType,
        sourceId: input.sourceId.toString(10),
        actorUserId: input.actorUserId?.toString(10) ?? null,
        actorCafeAccountId: input.actorCafeAccountId?.toString(10) ?? null,
        metadata: input.metadata ?? null,
      }),
    };
  }

  private normalizeReverseCommand(
    input: ReverseLedgerTransactionInput,
  ): NormalizedCommand {
    this.validateId(input.originalTransactionId, 'originalTransactionId');
    this.validateOptionalId(input.actorUserId, 'actorUserId');
    this.validateOptionalId(input.actorCafeAccountId, 'actorCafeAccountId');
    const idempotencyKey = this.normalizeIdempotencyKey(input.idempotencyKey);
    const occurredAt = this.normalizeDate(input.occurredAt);
    return {
      idempotencyKey,
      occurredAt,
      fingerprint: this.fingerprint({
        kind: 'REVERSAL',
        originalTransactionId: input.originalTransactionId.toString(10),
        actorUserId: input.actorUserId?.toString(10) ?? null,
        actorCafeAccountId: input.actorCafeAccountId?.toString(10) ?? null,
        metadata: input.metadata ?? null,
      }),
    };
  }

  private async requireWallet(
    transaction: Prisma.TransactionClient,
    walletId: bigint,
  ): Promise<WalletRecord> {
    const wallet = await transaction.cafeWallet.findFirst({
      where: {
        id: walletId,
        deleted_at: null,
        cafeAccount: { deleted_at: null },
      },
      select: {
        id: true,
        balance: true,
        version: true,
        customer_ledger_account_id: true,
        customerLedgerAccount: {
          select: {
            id: true,
            account_type: true,
            cafe_wallet_id: true,
            deleted_at: true,
          },
        },
      },
    });
    if (wallet === null) throw new LedgerNotFoundError('활성 Wallet이 없습니다.');
    if (
      wallet.customerLedgerAccount.deleted_at !== null ||
      wallet.customerLedgerAccount.account_type !== CafeLedgerAccountType.CUSTOMER_WALLET ||
      wallet.customerLedgerAccount.cafe_wallet_id !== wallet.id ||
      wallet.customerLedgerAccount.id !== wallet.customer_ledger_account_id
    ) {
      throw new LedgerUnavailableError('Wallet과 CUSTOMER_WALLET 연결이 유효하지 않습니다.');
    }
    return wallet;
  }

  private async requireActiveActors(
    transaction: Prisma.TransactionClient,
    actorUserId: bigint | undefined,
    actorCafeAccountId: bigint | undefined,
  ): Promise<void> {
    const [user, cafeAccount] = await Promise.all([
      actorUserId === undefined
        ? Promise.resolve(null)
        : transaction.user.findFirst({
            where: { id: actorUserId, deleted_at: null },
            select: { id: true },
          }),
      actorCafeAccountId === undefined
        ? Promise.resolve(null)
        : transaction.cafeAccount.findFirst({
            where: { id: actorCafeAccountId, deleted_at: null },
            select: { id: true },
          }),
    ]);
    if (actorUserId !== undefined && user === null) {
      throw new LedgerUnavailableError('활성 actor User가 없습니다.');
    }
    if (actorCafeAccountId !== undefined && cafeAccount === null) {
      throw new LedgerUnavailableError('활성 actor CafeAccount가 없습니다.');
    }
  }

  private async updateWallet(
    transaction: Prisma.TransactionClient,
    wallet: WalletRecord,
    nextBalance: bigint,
  ): Promise<void> {
    const updated = await transaction.cafeWallet.updateMany({
      where: { id: wallet.id, version: wallet.version, deleted_at: null },
      data: { balance: nextBalance, version: { increment: 1n } },
    });
    if (updated.count !== 1) {
      throw new LedgerConcurrencyError('Wallet version 경쟁이 발생했습니다.');
    }
  }

  private writeOutbox(
    transaction: Prisma.TransactionClient,
    ledgerTransactionId: bigint,
    walletId: bigint,
    balance: bigint,
    transactionType: CafeLedgerTransactionType,
    occurredAt: Date,
  ) {
    return transaction.outboxEvent.create({
      data: {
        aggregate_type: 'CAFE_WALLET',
        aggregate_id: walletId,
        event_type: 'CAFE_WALLET_BALANCE_CHANGED',
        payload: {
          walletId: walletId.toString(10),
          ledgerTransactionId: ledgerTransactionId.toString(10),
          transactionType,
          balance: balance.toString(10),
          occurredAt: occurredAt.toISOString(),
        },
      },
    });
  }

  private async findReplay(
    idempotencyKey: string,
    fingerprint: string,
    client: PrismaService | Prisma.TransactionClient = this.prisma,
  ): Promise<PostedLedgerTransaction | null> {
    const existing = await client.cafeLedgerTransaction.findUnique({
      where: { idempotency_key: idempotencyKey },
      select: { id: true, metadata: true },
    });
    if (existing === null) return null;
    const metadata = this.metadataRecord(existing.metadata);
    if (metadata.command_fingerprint !== fingerprint) {
      throw new LedgerConflictError('idempotency key가 다른 command에 사용되었습니다.');
    }
    try {
      return {
        ledgerTransactionId: existing.id,
        walletId: BigInt(metadata.wallet_id),
        balance: BigInt(metadata.wallet_balance_after),
        version: BigInt(metadata.wallet_version_after),
        replayed: true,
      };
    } catch {
      throw new LedgerUnavailableError('기존 멱등 결과 metadata가 유효하지 않습니다.');
    }
  }

  private commandMetadata(
    metadata: Prisma.InputJsonObject | undefined,
    fingerprint: string,
    walletId: bigint,
    balance: bigint,
    version: bigint,
  ): Prisma.InputJsonObject {
    return {
      ...(metadata ?? {}),
      command_fingerprint: fingerprint,
      wallet_id: walletId.toString(10),
      wallet_balance_after: balance.toString(10),
      wallet_version_after: version.toString(10),
    };
  }

  private async handleWriteError(
    error: unknown,
    command: Pick<NormalizedCommand, 'idempotencyKey' | 'fingerprint'>,
  ): Promise<PostedLedgerTransaction> {
    if (this.isPrismaError(error, 'P2002')) {
      const replay = await this.findReplay(command.idempotencyKey, command.fingerprint);
      if (replay !== null) return replay;
      throw new LedgerConflictError('원장 고유성 충돌이 발생했습니다.');
    }
    if (this.isPrismaError(error, 'P2034')) {
      throw new LedgerConcurrencyError('원장 transaction 직렬화 경쟁이 발생했습니다.');
    }
    throw error;
  }

  private assertBalanced(entries: Array<{ direction: LedgerEntryDirection; amount: bigint }>) {
    if (entries.length < 2 || entries.some((entry) => entry.amount <= 0n)) {
      throw new LedgerUnavailableError('분개는 양수 금액의 두 행 이상이어야 합니다.');
    }
    const debit = entries
      .filter((entry) => entry.direction === LedgerEntryDirection.DEBIT)
      .reduce((sum, entry) => sum + entry.amount, 0n);
    const credit = entries
      .filter((entry) => entry.direction === LedgerEntryDirection.CREDIT)
      .reduce((sum, entry) => sum + entry.amount, 0n);
    if (debit !== credit) {
      throw new LedgerUnavailableError('차변 합계와 대변 합계가 일치하지 않습니다.');
    }
  }

  private opposite(direction: LedgerEntryDirection): LedgerEntryDirection {
    return direction === LedgerEntryDirection.DEBIT
      ? LedgerEntryDirection.CREDIT
      : LedgerEntryDirection.DEBIT;
  }

  private fingerprint(value: unknown): string {
    return createHash('sha256').update(this.stableJson(value), 'utf8').digest('hex');
  }

  private stableJson(value: unknown): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) {
      return `[${value.map((item) => this.stableJson(item)).join(',')}]`;
    }
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${this.stableJson(record[key])}`)
      .join(',')}}`;
  }

  private metadataRecord(value: Prisma.JsonValue | null): Record<string, string> {
    if (value === null || Array.isArray(value) || typeof value !== 'object') {
      throw new LedgerUnavailableError('기존 멱등 결과 metadata가 없습니다.');
    }
    const record = value as Record<string, unknown>;
    for (const key of [
      'command_fingerprint',
      'wallet_id',
      'wallet_balance_after',
      'wallet_version_after',
    ]) {
      if (typeof record[key] !== 'string') {
        throw new LedgerUnavailableError('기존 멱등 결과 metadata가 유효하지 않습니다.');
      }
    }
    return record as Record<string, string>;
  }

  private normalizeIdempotencyKey(value: string): string {
    const normalized = value.trim();
    if (normalized.length === 0 || normalized.length > 120) {
      throw new LedgerInputError('idempotencyKey는 1~120자여야 합니다.');
    }
    return normalized;
  }

  private normalizeDate(value: Date | undefined): Date {
    const date = value ?? new Date();
    if (Number.isNaN(date.getTime())) throw new LedgerInputError('occurredAt이 유효하지 않습니다.');
    return date;
  }

  private validateOptionalId(value: bigint | undefined, name: string): void {
    if (value !== undefined) this.validateId(value, name);
  }

  private validateId(value: bigint, name: string): void {
    if (value <= 0n || value > MYSQL_SIGNED_BIGINT_MAX) {
      throw new LedgerInputError(`${name}은 양의 signed BIGINT여야 합니다.`);
    }
  }

  private validateNextWalletState(wallet: WalletRecord, nextBalance: bigint): void {
    if (wallet.balance < 0n || wallet.version < 0n) {
      throw new LedgerUnavailableError('Wallet 투영값 또는 version이 유효하지 않습니다.');
    }
    if (nextBalance > MYSQL_SIGNED_BIGINT_MAX) {
      throw new LedgerInputError('거래 후 Wallet 잔액이 signed BIGINT 범위를 벗어납니다.');
    }
    if (wallet.version >= MYSQL_SIGNED_BIGINT_MAX) {
      throw new LedgerUnavailableError('Wallet version을 더 증가시킬 수 없습니다.');
    }
  }

  private validateMagnitude(value: bigint): void {
    const magnitude = value < 0n ? -value : value;
    if (magnitude > MYSQL_SIGNED_BIGINT_MAX) {
      throw new LedgerInputError('walletDelta가 signed BIGINT 범위를 벗어났습니다.');
    }
  }

  private isPrismaError(error: unknown, code: string): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
  }
}
