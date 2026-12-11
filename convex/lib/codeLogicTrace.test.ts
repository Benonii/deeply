import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { traceCodeLogic } from './codeLogicTrace';

import type { CodeLogic, ModulePack } from './courseSchema';

const ENCLAVE_PYTHON_SAMPLE = `class Kms:
    def release(self, approval):
        return b"share" if approval == "ok" else None

kms = Kms()

def enclave(approval):
    share = kms.release(approval)
    return "called" if share else "refused"

print(enclave("ok"))`;

const ENCLAVE_TYPESCRIPT_SAMPLE = `class Kms {
  async release(approval: string): Promise<string | null> {
    return approval === "ok" ? "share" : null;
  }
}
const kms = new Kms();
async function enclave(approval: string): Promise<string> {
  const firstShare = await kms.release(approval);
  const secondShare = await kms.release(approval);
  return firstShare && secondShare ? "called" : "refused";
}
console.log(await enclave("ok"));`;

const ENCLAVE_LOGIC: CodeLogic = {
  goal: 'Only the enclave asks the key service for its share.',
  names: [],
  steps: [
    { title: 'The key service', text: 'It releases a share.', lines: { python: [[1, 5]], typescript: [[1, 6]] } },
    { title: 'The enclave', text: 'It asks for the share.', lines: { python: [[7, 9]], typescript: [[7, 11]] } },
    { title: 'A call', text: 'The browser calls the enclave.', lines: { python: [[11, 11]], typescript: [[12, 12]] } }
  ],
  diagram: {
    parties: [
      { id: 'browser', label: 'Browser', identifier: '<module>' },
      { id: 'enclave', label: 'Enclave', identifier: 'enclave' },
      { id: 'kms', label: 'Key service', identifier: 'kms' }
    ],
    messages: []
  }
};

const ENCLAVE_PACK: ModulePack = {
  id: 'enclave',
  n: 1,
  title: 'Enclave',
  kicker: 'Function parties',
  minutes: 5,
  summary: 'A top-level function stands for its own place.',
  sections: [
    {
      id: 'enclave',
      title: 'Enclave',
      blocks: [
        {
          type: 'code',
          title: 'An enclave function asks the key service',
          lang: 'python',
          code: ENCLAVE_PYTHON_SAMPLE,
          runnable: 'python',
          variants: [{ lang: 'typescript', code: ENCLAVE_TYPESCRIPT_SAMPLE, runnable: 'typescript' }],
          logic: ENCLAVE_LOGIC
        }
      ]
    }
  ]
};

describe('code logic tracing', () => {
  it('treats a top-level function party as its own place, also across awaits', async () => {
    const traces = await traceCodeLogic(ENCLAVE_PACK);
    const callsByLanguage = Object.fromEntries(
      traces.map((trace) => [
        trace.language,
        trace.events
          .filter((event) => event.kind === 'call')
          .map((event) => `${event.from}->${event.to}.${event.method}@${event.step}`)
      ])
    );
    assert.deepEqual(callsByLanguage, {
      python: ['browser->enclave.enclave@2', 'enclave->kms.release@2'],
      typescript: ['browser->enclave.enclave@2', 'enclave->kms.release@2', 'enclave->kms.release@2']
    });
  });
});
