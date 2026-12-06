export const ENVELOPE_PYTHON_SAMPLE = `import hashlib, hmac, secrets

def seal(key, plaintext):                      # toy AEAD from module 1
    nonce = secrets.token_bytes(12)            # fresh nonce every call
    stream = hashlib.sha256(key + nonce).digest()
    ct = bytes(a ^ b for a, b in zip(plaintext, stream))
    tag = hmac.new(key, nonce + ct, hashlib.sha256).digest()[:16]
    return nonce + ct + tag

def open_(key, blob):
    nonce, ct, tag = blob[:12], blob[12:-16], blob[-16:]
    if not hmac.compare_digest(tag, hmac.new(key, nonce + ct, hashlib.sha256).digest()[:16]):
        raise ValueError("tag mismatch")
    stream = hashlib.sha256(key + nonce).digest()
    return bytes(a ^ b for a, b in zip(ct, stream))

class ToyKMS:
    """Stands in for an HSM-backed KMS: the root key never leaves this object."""
    def __init__(self):
        self._root = secrets.token_bytes(32)
        self.calls = 0
    def generate_data_key(self):
        self.calls += 1
        dk = secrets.token_bytes(32)
        return dk, seal(self._root, dk)        # plaintext copy, wrapped copy
    def decrypt(self, wrapped):
        self.calls += 1
        return open_(self._root, wrapped)
    def rotate(self, wrapped_keys):
        old, self._root = self._root, secrets.token_bytes(32)
        return [seal(self._root, open_(old, w)) for w in wrapped_keys]

kms = ToyKMS()
rows = {}
for user, api_key in [("u1", b"sk_live_aa11"), ("u2", b"sk_live_bb22"), ("u3", b"sk_live_cc33")]:
    dk, wrapped = kms.generate_data_key()      # one data key per row
    rows[user] = {"wrapped_dk": wrapped, "ct": seal(dk, api_key)}
    del dk                                     # never stored in plaintext

# Read u2: ask the KMS to unwrap the data key, then decrypt locally.
dk = kms.decrypt(rows["u2"]["wrapped_dk"])
print("u2 ->", open_(dk, rows["u2"]["ct"]).decode())

# Rotate the root key: only the 32-byte wrapped keys change, API key ciphertexts do not.
before = [r["ct"] for r in rows.values()]
for r, new in zip(rows.values(), kms.rotate([r["wrapped_dk"] for r in rows.values()])):
    r["wrapped_dk"] = new
print("ciphertexts unchanged:", before == [r["ct"] for r in rows.values()])
print("u3 after rotation ->", open_(kms.decrypt(rows["u3"]["wrapped_dk"]), rows["u3"]["ct"]).decode())
print("KMS calls:", kms.calls)`;

export const ENVELOPE_TYPESCRIPT_SAMPLE = `const randomBytes = (size: number): Uint8Array => crypto.getRandomValues(new Uint8Array(size));
const join = (...parts: Uint8Array[]): Uint8Array => {
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  parts.reduce((offset, part) => (joined.set(part, offset), offset + part.length), 0);
  return joined;
};
const sha256 = async (...parts: Uint8Array[]) => new Uint8Array(await crypto.subtle.digest('SHA-256', join(...parts)));
const xor = (data: Uint8Array, stream: Uint8Array) => data.map((byte, index) => byte ^ stream[index]);

async function seal(key: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array> {
  const nonce = randomBytes(12);                      // fresh nonce every call
  const ciphertext = xor(plaintext, await sha256(key, nonce));
  const tag = (await sha256(key, nonce, ciphertext)).slice(0, 16);
  return join(nonce, ciphertext, tag);
}

async function open(key: Uint8Array, blob: Uint8Array): Promise<Uint8Array> {
  const [nonce, ciphertext, tag] = [blob.slice(0, 12), blob.slice(12, -16), blob.slice(-16)];
  const expected = (await sha256(key, nonce, ciphertext)).slice(0, 16);
  if (expected.some((byte, index) => byte !== tag[index])) throw new Error('tag mismatch');
  return xor(ciphertext, await sha256(key, nonce));
}

class ToyKMS {
  #root = randomBytes(32);                            // the root key never leaves this object
  calls = 0;
  async generateDataKey(): Promise<[Uint8Array, Uint8Array]> {
    this.calls += 1;
    const dataKey = randomBytes(32);
    return [dataKey, await seal(this.#root, dataKey)]; // plaintext copy, wrapped copy
  }
  async decrypt(wrapped: Uint8Array): Promise<Uint8Array> {
    this.calls += 1;
    return open(this.#root, wrapped);
  }
  async rotate(wrappedKeys: Uint8Array[]): Promise<Uint8Array[]> {
    const old = this.#root;
    this.#root = randomBytes(32);
    return Promise.all(wrappedKeys.map(async (wrapped) => seal(this.#root, await open(old, wrapped))));
  }
}

const kms = new ToyKMS();
const rows: Record<string, { wrappedDataKey: Uint8Array; ciphertext: Uint8Array }> = {};
for (const [user, apiKey] of [['u1', 'sk_live_aa11'], ['u2', 'sk_live_bb22'], ['u3', 'sk_live_cc33']]) {
  const [dataKey, wrapped] = await kms.generateDataKey(); // one data key per row
  rows[user] = { wrappedDataKey: wrapped, ciphertext: await seal(dataKey, new TextEncoder().encode(apiKey)) };
}

// Read u2: ask the KMS to unwrap the data key, then decrypt locally.
const dataKey = await kms.decrypt(rows.u2.wrappedDataKey);
console.log('u2 ->', new TextDecoder().decode(await open(dataKey, rows.u2.ciphertext)));

// Rotate the root key: only the 32-byte wrapped keys change, API key ciphertexts do not.
const before = Object.values(rows).map((row) => row.ciphertext);
const rewrapped = await kms.rotate(Object.values(rows).map((row) => row.wrappedDataKey));
Object.values(rows).forEach((row, index) => (row.wrappedDataKey = rewrapped[index]));
console.log('ciphertexts unchanged:', before.every((ciphertext, index) => ciphertext === Object.values(rows)[index].ciphertext) ? 'True' : 'False');
const u3Key = await kms.decrypt(rows.u3.wrappedDataKey);
console.log('u3 after rotation ->', new TextDecoder().decode(await open(u3Key, rows.u3.ciphertext)));
console.log('KMS calls:', kms.calls);`;
