import type { PyodideLoadOptions, PyodideRuntime } from './types';

export const PYODIDE_VERSION = '314.0.8';

export const PYODIDE_CDN_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const QUIET_LOADING: PyodideLoadOptions = { messageCallback: () => {}, errorCallback: () => {} };

export const SCRYPT_MENTION = /\bscrypt\b/;

export const OPENSSL_KEY_DERIVATION_SOURCE = `
import hashlib

def install_pbkdf2_hmac():
    if hasattr(hashlib, 'pbkdf2_hmac'):
        return
    inner_padding = bytes(value ^ 0x36 for value in range(256))
    outer_padding = bytes(value ^ 0x5C for value in range(256))

    def pbkdf2_hmac(hash_name, password, salt, iterations, dklen=None):
        if not isinstance(hash_name, str):
            raise TypeError(hash_name)
        password = bytes(memoryview(password))
        salt = bytes(memoryview(salt))
        inner = hashlib.new(hash_name)
        outer = hashlib.new(hash_name)
        block_size = getattr(inner, 'block_size', 64)
        if len(password) > block_size:
            password = hashlib.new(hash_name, password).digest()
        password = password + b'\\x00' * (block_size - len(password))
        inner.update(password.translate(inner_padding))
        outer.update(password.translate(outer_padding))
        if iterations < 1:
            raise ValueError(iterations)
        if dklen is None:
            dklen = outer.digest_size
        if dklen < 1:
            raise ValueError(dklen)

        def sign(message):
            inner_copy = inner.copy()
            outer_copy = outer.copy()
            inner_copy.update(message)
            outer_copy.update(inner_copy.digest())
            return outer_copy.digest()

        derived = b''
        block_number = 1
        while len(derived) < dklen:
            previous = sign(salt + block_number.to_bytes(4, 'big'))
            combined = int.from_bytes(previous, 'big')
            for _ in range(iterations - 1):
                previous = sign(previous)
                combined ^= int.from_bytes(previous, 'big')
            block_number += 1
            derived += combined.to_bytes(inner.digest_size, 'big')
        return derived[:dklen]

    hashlib.pbkdf2_hmac = pbkdf2_hmac

def install_scrypt():
    if hasattr(hashlib, 'scrypt'):
        return
    try:
        from Crypto.Protocol.KDF import scrypt as derive_scrypt_key
    except ImportError:
        return

    def scrypt(password, *, salt, n, r, p, maxmem=0, dklen=64):
        return derive_scrypt_key(bytes(memoryview(password)), bytes(memoryview(salt)), dklen, n, r, p)

    hashlib.scrypt = scrypt

install_pbkdf2_hmac()
install_scrypt()
`;

export async function preparePythonRun(runtime: PyodideRuntime, code: string): Promise<void> {
  await runtime.loadPackagesFromImports(code, QUIET_LOADING);
  if (SCRYPT_MENTION.test(code)) await runtime.loadPackage('pycryptodome', QUIET_LOADING);
  runtime.runPython(OPENSSL_KEY_DERIVATION_SOURCE, { globals: runtime.toPy({}) });
}
