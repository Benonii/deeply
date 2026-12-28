const PENDING_PAIRING_KEY = 'deeply-pending-pairing';

const PENDING_PAIRING_LIFETIME = 10 * 60 * 1000;

export function savePendingPairing(pairingCode: string, startedTime = Date.now()): void {
  localStorage.setItem(PENDING_PAIRING_KEY, `${startedTime}:${pairingCode}`);
}

export function forgetPendingPairing(): void {
  localStorage.removeItem(PENDING_PAIRING_KEY);
}

export function readPendingPairing(currentTime = Date.now()): string | null {
  const [startedTime, pairingCode] = (localStorage.getItem(PENDING_PAIRING_KEY) ?? '').split(':');
  if (!pairingCode || currentTime - Number(startedTime) > PENDING_PAIRING_LIFETIME) return null;
  return pairingCode;
}
