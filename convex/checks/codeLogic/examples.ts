import { ENVELOPE_PYTHON_SAMPLE, ENVELOPE_TYPESCRIPT_SAMPLE } from '../../lib/fixtures/envelopeSamples';

import type { CodeLogic, ModulePack } from '../../lib/courseSchema';

const KEY_SERVICE_CODE = [
  {
    symbol: 'ToyKMS',
    title: 'Whole class',
    summary: 'Holds the root key and wraps and unwraps data keys with it.',
    lines: { python: [17, 31], typescript: [24, 41] },
    notes: {
      python: [{ line: 18, text: 'The root key never leaves this object.' }],
      typescript: [{ line: 25, text: 'The root key never leaves this object.' }]
    }
  },
  {
    symbol: 'generate_data_key',
    title: 'Make a data key',
    summary: 'Returns a new data key twice: in plain and locked with the root key.',
    lines: { python: [22, 25], typescript: [27, 31] },
    notes: {
      python: [{ line: 25, text: 'The root key locks the copy here, but never leaves this object.' }],
      typescript: [{ line: 30, text: 'The root key locks the copy here, but never leaves this object.' }]
    }
  },
  {
    symbol: 'decrypt',
    title: 'Unlock a data key',
    summary: 'Unlocks one locked data key with the root key.',
    lines: { python: [26, 28], typescript: [32, 35] }
  },
  {
    symbol: 'rotate',
    title: 'Swap the root key',
    summary: 'Unlocks every data key with the old root key and locks it again with a new one.',
    lines: { python: [29, 31], typescript: [36, 40] }
  }
] satisfies NonNullable<NonNullable<CodeLogic['diagram']>['parties'][number]['code']>;

const ENVELOPE_LOGIC: CodeLogic = {
  goal: 'Each API key is locked with its own data key, so swapping the root key only touches the small locked data keys.',
  names: [
    { plain: 'key service', identifier: 'ToyKMS' },
    { plain: 'database', identifier: 'rows' },
    { plain: 'lock', identifier: 'seal' },
    { plain: 'unlock', identifier: 'open_' }
  ],
  steps: [
    {
      title: 'Lock and unlock helpers',
      text: 'Two small helpers lock and unlock bytes with a key.',
      lines: { python: [[1, 15]], typescript: [[1, 22]] },
      skippable: true
    },
    {
      title: 'The key service',
      text: 'The key service keeps the root key and never hands it out.',
      lines: { python: [[17, 31]], typescript: [[24, 41]] }
    },
    {
      title: "Store each user's API key",
      text: 'For each user the app asks for a new data key, locks the API key with it and stores only locked copies.',
      lines: { python: [[33, 38]], typescript: [[43, 48]] },
      holds: [
        {
          claim: 'Three rows are stored',
          check: { python: 'len(rows) == 3', typescript: 'Object.keys(rows).length === 3' }
        },
        {
          claim: 'No row holds an API key in plain text',
          check: {
            python: "all(b'sk_live' not in row['ct'] for row in rows.values())",
            typescript:
              "Object.values(rows).every((row) => !new TextDecoder().decode(row.ciphertext).includes('sk_live'))"
          }
        }
      ]
    },
    {
      title: "Read u2's API key",
      text: "The key service unlocks u2's data key, and the app unlocks the API key itself.",
      lines: { python: [[40, 42]], typescript: [[50, 52]] },
      prints: 'u2 -> sk_live_bb22'
    },
    {
      title: 'Swap the root key',
      text: 'The key service locks every data key again under a new root key. The locked API keys stay the same.',
      lines: { python: [[44, 48]], typescript: [[54, 58]] },
      prints: 'ciphertexts unchanged: True',
      holds: [
        {
          claim: 'The key service was asked 4 times so far',
          check: { python: 'kms.calls == 4', typescript: 'kms.calls === 4' }
        }
      ]
    },
    {
      title: 'Read u3 again',
      text: "u3's API key still unlocks after the swap.",
      lines: { python: [[49, 50]], typescript: [[59, 61]] },
      prints: 'u3 after rotation -> sk_live_cc33\nKMS calls: 5'
    }
  ],
  diagram: {
    parties: [
      { id: 'key', label: 'Key service', sub: 'ToyKMS', identifier: 'kms', code: KEY_SERVICE_CODE },
      { id: 'app', label: 'App server', sub: 'main code', identifier: '<module>' },
      { id: 'database', label: 'Database', sub: 'rows', identifier: 'rows' }
    ],
    messages: [
      {
        id: 'ask-data-key',
        from: 'app',
        to: 'key',
        label: 'new data key?',
        step: 3,
        lines: { python: [36, 36], typescript: [46, 46] },
        calls: 'generate_data_key'
      },
      {
        id: 'data-key',
        from: 'key',
        to: 'app',
        label: 'plain + locked copy',
        step: 3,
        lines: { python: [36, 36], typescript: [46, 46] }
      },
      {
        id: 'store-row',
        from: 'app',
        to: 'database',
        label: 'save both locked keys',
        step: 3,
        lines: { python: [37, 37], typescript: [47, 47] }
      },
      {
        id: 'unlock-u2',
        from: 'app',
        to: 'key',
        label: "unlock u2's data key",
        step: 4,
        lines: { python: [41, 41], typescript: [51, 51] },
        calls: 'decrypt'
      },
      {
        id: 'u2-key',
        from: 'key',
        to: 'app',
        label: 'plain data key',
        step: 4,
        lines: { python: [41, 41], typescript: [51, 51] }
      },
      {
        id: 'rotate',
        from: 'app',
        to: 'key',
        label: 'rotate 3 locked keys',
        step: 5,
        lines: { python: [46, 46], typescript: [56, 56] },
        calls: 'rotate'
      },
      {
        id: 'relocked',
        from: 'key',
        to: 'app',
        label: '3 re-locked keys',
        step: 5,
        lines: { python: [46, 46], typescript: [56, 56] }
      },
      {
        id: 'save-relocked',
        from: 'app',
        to: 'database',
        label: 'save new locked keys',
        step: 5,
        lines: { python: [47, 47], typescript: [57, 57] }
      },
      {
        id: 'unlock-u3',
        from: 'app',
        to: 'key',
        label: "unlock u3's data key",
        step: 6,
        lines: { python: [49, 49], typescript: [59, 59] },
        calls: 'decrypt'
      },
      {
        id: 'u3-key',
        from: 'key',
        to: 'app',
        label: 'plain data key',
        step: 6,
        lines: { python: [49, 49], typescript: [59, 59] }
      }
    ],
    readerQuestions: [
      { question: 'Which part keeps the root key?', answer: 'Key service' },
      { question: 'What does the database store for each user?', answer: 'locked keys' },
      { question: 'Which part unlocks the API key itself?', answer: 'App server' },
      { question: 'How many locked keys does the root key swap touch?', answer: '3' }
    ]
  }
};

export function buildEnvelopePack(
  logic: CodeLogic | undefined,
  typescriptSample = ENVELOPE_TYPESCRIPT_SAMPLE
): ModulePack {
  return {
    id: 'envelope-encryption',
    n: 3,
    title: 'Envelope encryption',
    kicker: 'One key per row',
    minutes: 12,
    summary: 'Lock each API key with its own data key and keep the root key in a key service.',
    sections: [
      {
        id: 'envelope',
        title: 'Envelope encryption with root key rotation',
        blocks: [
          {
            type: 'code',
            title: 'Envelope encryption with a per-row data key and root key rotation',
            lang: 'python',
            code: ENVELOPE_PYTHON_SAMPLE,
            runnable: 'python',
            variants: [{ lang: 'typescript', code: typescriptSample, runnable: 'typescript' }],
            ...(logic === undefined ? {} : { logic })
          }
        ]
      }
    ]
  };
}

export const codeLogicExamples = {
  logic: ENVELOPE_LOGIC,
  typescriptSample: ENVELOPE_TYPESCRIPT_SAMPLE
};
