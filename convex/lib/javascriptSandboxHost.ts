'use node';

import { createHash, randomBytes, randomUUID } from 'node:crypto';

import type { QuickJSContext, QuickJSHandle } from 'quickjs-emscripten';
import type { SandboxHostCallbacks } from './types';

const RANDOM_BYTES_LIMIT = 65536;

const DIGEST_NAMES: Record<string, string> = {
  'SHA-1': 'sha1',
  'SHA-256': 'sha256',
  'SHA-384': 'sha384',
  'SHA-512': 'sha512'
};

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
};

const readBytes = (context: QuickJSContext, handle: QuickJSHandle): Uint8Array =>
  context.getArrayBuffer(handle).consume((lifetime) => lifetime.value.slice());

const digestBytes = (algorithm: string, bytes: Uint8Array): ArrayBuffer => {
  const nodeName = DIGEST_NAMES[algorithm.toUpperCase()];
  if (nodeName === undefined) throw new Error(`NotSupportedError: ${algorithm} is not a supported digest`);
  return toArrayBuffer(createHash(nodeName).update(bytes).digest());
};

const drawRandomBytes = (count: number): ArrayBuffer => {
  if (count > RANDOM_BYTES_LIMIT) throw new Error(`QuotaExceededError: at most ${RANDOM_BYTES_LIMIT} bytes at a time`);
  return toArrayBuffer(randomBytes(count));
};

export function installSandboxHost(context: QuickJSContext, callbacks: SandboxHostCallbacks): void {
  const readString = (handle: QuickJSHandle) => context.getString(handle);
  const functions: Record<string, (...handles: QuickJSHandle[]) => QuickJSHandle | undefined> = {
    write: (stream, text) => {
      callbacks.write(readString(stream) === 'stderr' ? 'stderr' : 'stdout', readString(text));
      return undefined;
    },
    schedule: (timerID, delay) => {
      callbacks.schedule(context.getNumber(timerID), context.getNumber(delay));
      return undefined;
    },
    encodeText: (text) => context.newArrayBuffer(toArrayBuffer(new TextEncoder().encode(readString(text)))),
    decodeText: (buffer) => context.newString(new TextDecoder().decode(readBytes(context, buffer))),
    randomBytes: (count) => context.newArrayBuffer(drawRandomBytes(context.getNumber(count))),
    randomUUID: () => context.newString(randomUUID()),
    digest: (algorithm, buffer) =>
      context.newArrayBuffer(digestBytes(readString(algorithm), readBytes(context, buffer))),
    decodeBase64: (text) => context.newString(atob(readString(text))),
    encodeBase64: (text) => context.newString(btoa(readString(text))),
    now: () => context.newNumber(performance.now())
  };
  const host = context.newObject();
  for (const [name, implementation] of Object.entries(functions))
    context.newFunction(name, implementation).consume((handle) => context.setProp(host, name, handle));
  context.setProp(context.global, '__host', host);
  host.dispose();
}
