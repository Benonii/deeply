import { fakeModule } from '../../generate/fake';
import { resolveCodeReference } from '../../generate/github';
import { iteratorProtocolModule } from '../../lib/fixtures/pythonGeneratorsModules';
import type { ModulePack } from '../../lib/courseSchema';

export const keyStorageOriginal = `import hashlib, hmac, secrets

def keystream(key, nonce, length):
    out = b""
    counter = 0
    while len(out) < length:
        out += hashlib.sha256(key + nonce + counter.to_bytes(4, "big")).digest()
        counter += 1
    return out[:length]

def seal(key, nonce, plaintext):
    enc_key, mac_key = key[:32], key[32:]
    ct = bytes(a ^ b for a, b in zip(plaintext, keystream(enc_key, nonce, len(plaintext))))
    tag = hmac.new(mac_key, nonce + ct, hashlib.sha256).digest()[:16]
    return ct + tag

def open_(key, nonce, sealed):
    enc_key, mac_key = key[:32], key[32:]
    ct, tag = sealed[:-16], sealed[-16:]
    expected = hmac.new(mac_key, nonce + ct, hashlib.sha256).digest()[:16]
    if not hmac.compare_digest(tag, expected):
        raise ValueError("tag mismatch: ciphertext was modified")
    return bytes(a ^ b for a, b in zip(ct, keystream(enc_key, nonce, len(ct))))

key = bytes(range(64))
nonce = bytes(12)
api_key = b"sk_live_4f9a2c"

sealed = seal(key, nonce, api_key)
print("stored bytes:", len(sealed), "=", len(api_key), "ciphertext +", 16, "tag")
print("decrypts to:", open_(key, nonce, sealed).decode())

tampered = bytearray(sealed)
tampered[0] ^= 1
try:
    open_(key, nonce, bytes(tampered))
except ValueError as err:
    print("tampered copy:", err)
`;

export const keyStorageRewritten = `import hashlib
import hmac

ENCRYPTION_KEY_LENGTH = 32
AUTHENTICATION_TAG_LENGTH = 16
COUNTER_BYTE_LENGTH = 4


def derive_keystream(encryption_key, nonce, keystream_length):
    keystream = b""
    block_counter = 0
    while len(keystream) < keystream_length:
        counter_bytes = block_counter.to_bytes(COUNTER_BYTE_LENGTH, "big")
        keystream += hashlib.sha256(encryption_key + nonce + counter_bytes).digest()
        block_counter += 1
    return keystream[:keystream_length]


def xor_with_keystream(message_bytes, encryption_key, nonce):
    keystream = derive_keystream(encryption_key, nonce, len(message_bytes))
    return bytes(message_byte ^ keystream_byte for message_byte, keystream_byte in zip(message_bytes, keystream))


def split_master_key(master_key):
    return master_key[:ENCRYPTION_KEY_LENGTH], master_key[ENCRYPTION_KEY_LENGTH:]


def compute_authentication_tag(authentication_key, nonce, ciphertext):
    full_tag = hmac.new(authentication_key, nonce + ciphertext, hashlib.sha256).digest()
    return full_tag[:AUTHENTICATION_TAG_LENGTH]


def seal(master_key, nonce, plaintext):
    encryption_key, authentication_key = split_master_key(master_key)
    ciphertext = xor_with_keystream(plaintext, encryption_key, nonce)
    authentication_tag = compute_authentication_tag(authentication_key, nonce, ciphertext)
    return ciphertext + authentication_tag


def unseal(master_key, nonce, sealed_message):
    encryption_key, authentication_key = split_master_key(master_key)
    ciphertext = sealed_message[:-AUTHENTICATION_TAG_LENGTH]
    received_tag = sealed_message[-AUTHENTICATION_TAG_LENGTH:]
    expected_tag = compute_authentication_tag(authentication_key, nonce, ciphertext)
    if not hmac.compare_digest(received_tag, expected_tag):
        raise ValueError("tag mismatch: ciphertext was modified")
    return xor_with_keystream(ciphertext, encryption_key, nonce)


master_key = bytes(range(64))
nonce = bytes(12)
api_key = b"sk_live_4f9a2c"

sealed_message = seal(master_key, nonce, api_key)
print("stored bytes:", len(sealed_message), "=", len(api_key), "ciphertext +", AUTHENTICATION_TAG_LENGTH, "tag")
print("decrypts to:", unseal(master_key, nonce, sealed_message).decode())

tampered_message = bytearray(sealed_message)
tampered_message[0] ^= 1
try:
    unseal(master_key, nonce, bytes(tampered_message))
except ValueError as tamper_error:
    print("tampered copy:", tamper_error)
`;

export const typescriptFailing = `function sumPrices(arr: number[]): number {
  let acc = 0;
  for (const el of arr) acc += el;
  return acc;
}
const { total: tmp, ...opts } = summarize([1, 2, 3]);
const fmt = (n: number) => n.toFixed(2);
console.log(fmt(sumPrices([1.5, 2.25])), opts, tmp);
`;

export const typescriptPassing = `function sumPrices(prices: number[]): number {
  let total = 0;
  for (const price of prices) total += price;
  return total;
}
const { total: grandTotal, ...remainingFields } = summarize([1, 2, 3]);
const formatPrice = (price: number) => price.toFixed(2);
console.log(formatPrice(sumPrices([1.5, 2.25])), JSON.stringify(remainingFields), grandTotal);
`;

export const goFailing = `package main

import (
	"fmt"
	"strings"
)

func countWords(s string) map[string]int {
	cnt := map[string]int{}
	for _, w := range strings.Fields(s) {
		cnt[w]++
	}
	return cnt
}

func main() {
	res, err := fmt.Println(countWords("to be or not to be"))
	fmt.Println(res, err)
}
`;

export const goPassing = `package main

import (
	"fmt"
	"strings"
)

func countWords(sentence string) map[string]int {
	wordCounts := map[string]int{}
	for _, word := range strings.Fields(sentence) {
		wordCounts[word]++
	}
	return wordCounts
}

func main() {
	bytesWritten, writeError := fmt.Println(countWords("to be or not to be"))
	if writeError != nil {
		return
	}
	fmt.Println(bytesWritten)
}
`;

export const rustFailing = `fn mean(vals: &[f64]) -> f64 {
    let len = vals.len() as f64;
    let total: f64 = vals.iter().map(|v| v * 1.0).sum();
    total / len
}

fn main() {
    let (prev, cur) = (1.0, 4.0);
    println!("{}", mean(&[prev, cur]));
}
`;

export const rustPassing = `fn mean(readings: &[f64]) -> f64 {
    let reading_count = readings.len() as f64;
    let total: f64 = readings.iter().map(|reading| reading * 1.0).sum();
    total / reading_count
}

fn main() {
    let (previous_reading, current_reading) = (1.0, 4.0);
    println!("{}", mean(&[previous_reading, current_reading]));
}
`;

export function packWithCode(lang: string, code: string, title?: string): ModulePack {
  return {
    ...iteratorProtocolModule,
    sections: [
      {
        id: 'worked-example',
        title: 'A worked example',
        blocks: [
          { type: 'p', text: 'Read the code, then run it.' },
          { type: 'code', lang, code, ...(title === undefined ? {} : { title }) }
        ]
      }
    ]
  };
}

const repoFile = {
  path: 'crypto/seal.py',
  text: keyStorageOriginal
};

const repoOutline = {
  id: 'sealing',
  title: 'Sealing a key',
  kicker: 'How the store encrypts',
  summary: 'Follow one key through the sealing code.',
  minutes: 20,
  plan: '- quote the sealing code',
  files: [repoFile.path]
};

const { codeRefs: repoExcerptRequests, ...repoModule } = fakeModule(repoOutline, 1, repoFile);

const repoExcerpts = repoExcerptRequests.map((request) =>
  resolveCodeReference(request, [repoFile], { owner: 'example', name: 'key-store', sha: 'abc123' })
);

export const readableNamesExamples = {
  keyStorageFailing: packWithCode('python', keyStorageOriginal, 'seal.py'),
  keyStoragePassing: packWithCode('python', keyStorageRewritten, 'seal.py'),
  keyStorageFlagged: ['ct', 'enc_key', 'mac_key', 'a', 'b', 'out', 'err', 'open_'],
  typescriptFlagged: ['arr', 'acc', 'el', 'tmp', 'opts', 'fmt', 'n'],
  goFlagged: ['s', 'cnt', 'w', 'res', 'err'],
  rustFlagged: ['vals', 'len', 'v', 'prev', 'cur'],
  repoExcerpts,
  repoPack: repoModule satisfies ModulePack
};

export const sealedBoxOriginal = `import hashlib, secrets
P = 2**521 - 1
G = 3
def keypair():
    sk = secrets.randbelow(P - 2) + 1
    return sk, pow(G, sk, P)
store_sk, store_pk = keypair()
eph_sk, eph_pk = keypair()
k = hashlib.sha256(pow(store_pk, eph_sk, P).to_bytes(66, "big")).digest()
del eph_sk, k
eph_pk, ct = (eph_pk, b"sealed")`;

export const sealedBoxFlagged = ['P', 'G', 'sk', 'store_sk', 'store_pk', 'eph_sk', 'eph_pk', 'k', 'ct'];
