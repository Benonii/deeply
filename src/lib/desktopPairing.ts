import { PRODUCTION_WEB_URL } from './deployment';

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PAIRING_CODE_LENGTH = 24;
const CHECK_CODE_LENGTH = 8;

const PAIRED_APP_PARAMETER = 'app';
const PHONE_APP = 'phone';

export const DESKTOP_CONNECT_PATH = '/desktop/connect';
export const PHONE_PAIRING_QUERY = `${PAIRED_APP_PARAMETER}=${PHONE_APP}`;

export function createPairingCode(): string {
  const randomValues = crypto.getRandomValues(new Uint8Array(PAIRING_CODE_LENGTH));
  return Array.from(randomValues, (randomByte) => PAIRING_ALPHABET[randomByte % PAIRING_ALPHABET.length]).join('');
}

export function formatCheckCode(pairingCode: string): string {
  const checkCode = pairingCode.slice(0, CHECK_CODE_LENGTH);
  return `${checkCode.slice(0, CHECK_CODE_LENGTH / 2)}-${checkCode.slice(CHECK_CODE_LENGTH / 2)}`;
}

export function buildConnectURL(pairingCode: string): string {
  return `${PRODUCTION_WEB_URL}${DESKTOP_CONNECT_PATH}?code=${pairingCode}`;
}

export function readPairingCodeFromURL(): string {
  return new URLSearchParams(location.search).get('code') ?? '';
}

export function isPhonePairing(): boolean {
  return new URLSearchParams(location.search).get(PAIRED_APP_PARAMETER) === PHONE_APP;
}
