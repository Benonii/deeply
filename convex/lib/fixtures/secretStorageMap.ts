import type { ConceptMap } from '../conceptMapSchema';

export const secretStorageMap: ConceptMap = {
  schemaVersion: 2,
  goal: {
    text: 'Store user API keys so that a leaked database alone does not reveal them.',
    conceptIds: ['key-derivation']
  },
  concepts: [
    {
      id: 'symmetric-encryption',
      name: 'symmetric encryption',
      definition: 'Encryption where the same key locks and unlocks a message.',
      role: 'core',
      sourceIds: ['nist-kdf']
    },
    {
      id: 'password-hashing',
      name: 'password hashing',
      definition: 'Turning a password into a stored value with a slow, salted function so guesses stay expensive.',
      role: 'core',
      sourceIds: ['nist-kdf']
    },
    {
      id: 'key-derivation',
      name: 'key derivation',
      definition: 'Turning one strong secret into several independent keys, each labelled for one job.',
      role: 'core',
      sourceIds: ['nist-kdf']
    }
  ],
  edges: [
    { from: 'symmetric-encryption', to: 'password-hashing' },
    { from: 'password-hashing', to: 'key-derivation' }
  ],
  modules: [
    {
      id: 'encryption-primitives',
      order: 1,
      conceptIds: ['symmetric-encryption'],
      objective: { verb: 'encrypt', object: 'a stored API key', context: 'in a web service database' }
    },
    {
      id: 'passwords-to-keys',
      order: 2,
      conceptIds: ['password-hashing', 'key-derivation'],
      objective: { verb: 'derive', object: 'separate keys from one password', context: 'for a key store' }
    }
  ],
  sources: [
    {
      id: 'nist-kdf',
      url: 'https://csrc.nist.gov/pubs/sp/800/108/r1/upd1/final',
      title: 'Recommendation for Key Derivation Using Pseudorandom Functions',
      tier: 1,
      claims: [
        {
          quote: 'A key-derivation function is used to derive keying material from a secret.',
          url: 'https://csrc.nist.gov/pubs/sp/800/108/r1/upd1/final',
          conceptId: 'key-derivation'
        }
      ]
    }
  ]
};
