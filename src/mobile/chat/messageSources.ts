import type { MessagePart } from '../types';

const SOURCE_LIMIT = 12;

interface MessageSource {
  address: string;
  host: string;
}

function readHost(address: string): string {
  try {
    return new URL(address).hostname.replace(/^www\./, '');
  } catch {
    return address;
  }
}

export function listMessageSources(parts: MessagePart[]): MessageSource[] {
  const sourcesByHost = new Map<string, MessageSource>();
  for (const part of parts) {
    if (part.type !== 'source-url' || typeof part.url !== 'string') continue;
    const host = readHost(part.url);
    if (!sourcesByHost.has(host)) sourcesByHost.set(host, { address: part.url, host });
  }
  return [...sourcesByHost.values()].slice(0, SOURCE_LIMIT);
}
