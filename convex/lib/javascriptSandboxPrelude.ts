export const JAVASCRIPT_SANDBOX_PRELUDE = `(() => {
  const host = globalThis.__host;
  delete globalThis.__host;
  const formatValue = (value) => {
    if (typeof value === 'string') return value;
    if (typeof value === 'bigint') return value + 'n';
    if (value instanceof Error) return value.name + ': ' + value.message;
    try {
      const json = JSON.stringify(value);
      return json === undefined ? String(value) : json;
    } catch {
      return String(value);
    }
  };
  const writeTo = (stream) => (...values) => host.write(stream, values.map(formatValue).join(' ') + '\\n');
  globalThis.console = {
    log: writeTo('stdout'),
    info: writeTo('stdout'),
    debug: writeTo('stdout'),
    warn: writeTo('stderr'),
    error: writeTo('stderr')
  };
  const timers = new Map();
  let lastTimerID = 0;
  const schedule = (callback, milliseconds, callbackArguments, repeats) => {
    lastTimerID += 1;
    const delay = Math.max(0, Number(milliseconds) || 0);
    timers.set(lastTimerID, { callback, callbackArguments, repeats, delay });
    host.schedule(lastTimerID, delay);
    return lastTimerID;
  };
  const clearTimer = (timerID) => timers.delete(timerID);
  globalThis.setTimeout = (callback, milliseconds, ...callbackArguments) =>
    schedule(callback, milliseconds, callbackArguments, false);
  globalThis.setInterval = (callback, milliseconds, ...callbackArguments) =>
    schedule(callback, milliseconds, callbackArguments, true);
  globalThis.clearTimeout = clearTimer;
  globalThis.clearInterval = clearTimer;
  globalThis.queueMicrotask = (callback) => Promise.resolve().then(callback);
  const copyBytes = (data) => {
    const view = ArrayBuffer.isView(data)
      ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      : new Uint8Array(data);
    return view.slice().buffer;
  };
  globalThis.TextEncoder = class TextEncoder {
    get encoding() {
      return 'utf-8';
    }
    encode(text = '') {
      return new Uint8Array(host.encodeText(String(text)));
    }
  };
  globalThis.TextDecoder = class TextDecoder {
    get encoding() {
      return 'utf-8';
    }
    decode(data) {
      return data === undefined ? '' : host.decodeText(copyBytes(data));
    }
  };
  globalThis.crypto = {
    getRandomValues(array) {
      const random = new Uint8Array(host.randomBytes(array.byteLength));
      new Uint8Array(array.buffer, array.byteOffset, array.byteLength).set(random);
      return array;
    },
    randomUUID: () => host.randomUUID(),
    subtle: {
      digest: async (algorithm, data) =>
        host.digest(typeof algorithm === 'string' ? algorithm : algorithm.name, copyBytes(data))
    }
  };
  globalThis.atob = (text) => host.decodeBase64(String(text));
  globalThis.btoa = (text) => host.encodeBase64(String(text));
  globalThis.performance = { now: () => host.now() };
  globalThis.self = globalThis;
  return (timerID) => {
    const timer = timers.get(timerID);
    if (timer === undefined) return;
    if (timer.repeats) host.schedule(timerID, timer.delay);
    else timers.delete(timerID);
    timer.callback(...timer.callbackArguments);
  };
})()`;
