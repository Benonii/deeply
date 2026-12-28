import Device from '../native/NativeDevice';

function fillWithRandomBytes(target: Uint8Array): Uint8Array {
  target.set(Device.createRandomBytes(target.length));
  return target;
}

function defineGlobal(name: string, globalObject: object) {
  Object.defineProperty(globalThis, name, { value: globalObject, configurable: true });
}

defineGlobal('localStorage', {
  getItem: (key: string) => Device.readValue(key),
  setItem: (key: string, text: string) => Device.saveValue(key, String(text)),
  removeItem: (key: string) => Device.removeValue(key)
});

defineGlobal('crypto', { ...globalThis.crypto, getRandomValues: fillWithRandomBytes });
