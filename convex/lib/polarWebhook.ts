import type { BillingStatus } from './types';
import type { PolarSubscriptionStatus } from './polarTypes';

const encoder = new TextEncoder();
const TOLERANCE_SECONDS = 5 * 60;

function decodeBase64(encoded: string): Uint8Array<ArrayBuffer> | null {
  try {
    const raw = atob(encoded);
    const bytes = new Uint8Array(new ArrayBuffer(raw.length));
    for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index);
    return bytes;
  } catch {
    return null;
  }
}

function importVerifyKey(key: Uint8Array<ArrayBuffer>) {
  return crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
}

function listCandidateKeys(secret: string): Uint8Array<ArrayBuffer>[] {
  const keys = [encoder.encode(secret)];
  const decoded = decodeBase64(secret.startsWith('whsec_') ? secret.slice(6) : secret);
  if (decoded && decoded.byteLength > 0) keys.push(decoded);
  return keys;
}

async function hasValidSignature(content: Uint8Array<ArrayBuffer>, signatures: string, secret: string) {
  const givenSignatures = signatures
    .split(' ')
    .filter((signature) => signature.startsWith('v1,'))
    .flatMap((signature) => decodeBase64(signature.slice(3)) ?? []);
  for (const key of listCandidateKeys(secret)) {
    const verifier = await importVerifyKey(key);
    for (const signature of givenSignatures)
      if (await crypto.subtle.verify('HMAC', verifier, signature, content)) return true;
  }
  return false;
}

export async function readVerifiedPolarWebhook(request: Request, secret: string, now: number): Promise<string | null> {
  const webhookID = request.headers.get('webhook-id');
  const timestamp = Number(request.headers.get('webhook-timestamp'));
  const signatures = request.headers.get('webhook-signature');
  if (!secret || !webhookID || !signatures || !Number.isFinite(timestamp)) return null;
  if (Math.abs(now / 1000 - timestamp) > TOLERANCE_SECONDS) return null;
  const body = await request.text();
  const content = encoder.encode(`${webhookID}.${Math.floor(timestamp)}.${body}`);
  return (await hasValidSignature(content, signatures, secret)) ? body : null;
}

export function readBillingStatusForSubscription(status: PolarSubscriptionStatus): BillingStatus | null {
  switch (status) {
    case 'active':
    case 'trialing':
      return 'active';
    case 'past_due':
    case 'unpaid':
      return 'past_due';
    case 'canceled':
    case 'incomplete_expired':
    case 'paused':
    case 'trial_ended':
      return 'canceled';
    case 'incomplete':
      return null;
    default: {
      const unhandledStatus: never = status;
      throw new Error(`Unknown subscription status ${unhandledStatus}`);
    }
  }
}
