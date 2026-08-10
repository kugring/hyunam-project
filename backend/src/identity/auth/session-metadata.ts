import { isIP } from 'node:net';

const USER_AGENT_MAX_CHARACTERS = 500;
const IP_ADDRESS_MAX_CHARACTERS = 45;

export interface SessionMetadataInput {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface SessionMetadata {
  userAgent: string | null;
  ipAddress: string | null;
}

export function normalizeSessionMetadata(input: SessionMetadataInput): SessionMetadata {
  const userAgent = normalizeText(input.userAgent);
  const ipAddress = normalizeText(input.ipAddress);

  return {
    userAgent:
      userAgent === null
        ? null
        : Array.from(userAgent).slice(0, USER_AGENT_MAX_CHARACTERS).join(''),
    ipAddress:
      ipAddress !== null &&
      ipAddress.length <= IP_ADDRESS_MAX_CHARACTERS &&
      isIP(ipAddress) !== 0
        ? ipAddress
        : null,
  };
}

function normalizeText(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized === undefined || normalized.length === 0 ? null : normalized;
}
