import type { BearerCredentialReading } from './types';

const SECRET_BYTES = 24;
const SECRET_LABEL = 'dk_';
const DISPLAYED_SECRET_CHARACTERS = 6;

export const AGENT_KEY_PATTERN = new RegExp(`^${SECRET_LABEL}[0-9a-f]{${SECRET_BYTES * 2}}$`);

const BEARER_TOKEN_PATTERN = /^[A-Za-z0-9\-._~+/]+=*$/;

export const AGENT_KEY_NAME_MAX_LENGTH = 60;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function createAgentKeySecret(): string {
  return `${SECRET_LABEL}${toHex(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)))}`;
}

export async function hashAgentKeySecret(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return toHex(new Uint8Array(digest));
}

export function readAgentKeyPrefix(secret: string): string {
  return secret.slice(0, SECRET_LABEL.length + DISPLAYED_SECRET_CHARACTERS);
}

export function readBearerCredential(authorization: string | null): BearerCredentialReading {
  const credential = authorization ? (/^Bearer\s+(.*)$/i.exec(authorization.trim())?.[1] ?? '') : '';
  if (credential.length === 0) return { kind: 'missing' };
  if (credential.startsWith(SECRET_LABEL)) {
    return AGENT_KEY_PATTERN.test(credential) ? { kind: 'agentKey', secret: credential } : { kind: 'malformed' };
  }
  return BEARER_TOKEN_PATTERN.test(credential) ? { kind: 'accessToken', token: credential } : { kind: 'malformed' };
}
