import type { Block, ModulePack } from '../courseSchema';

export const derivedKeysCheck: Block = {
  type: 'check',
  q: 'A chat app holds one 32-byte session secret and needs one key for encrypting messages and another for signing them. What should it do?',
  options: [
    'Run HKDF on the session secret twice, with a different info label each time',
    'Use the session secret as both keys, since it is already random',
    'Run PBKDF2 on the session secret with 600,000 rounds for each key'
  ],
  answer: 0,
  explain:
    'The secret is already strong, so a fast derivation is enough, and the label keeps the two keys independent. PBKDF2 would only add delay, and one key for two jobs lets a flaw in one use leak into the other.',
  conceptId: 'key-derivation'
};

export const passwordsToKeysModule: ModulePack = {
  id: 'passwords-to-keys',
  n: 2,
  title: 'From passwords to keys',
  kicker: 'Why a password is never a key',
  minutes: 12,
  summary:
    'A password is too short and too guessable to lock data. A slow function stretches it, and a fast one splits a strong secret into keys.',
  schemaVersion: 2,
  conceptIds: ['password-hashing', 'key-derivation'],
  glossary: [
    {
      id: 'kdf',
      term: 'key derivation function (KDF)',
      definition: 'A function that turns a secret, such as a password, into a key of a fixed length.'
    },
    {
      id: 'pbkdf2',
      term: 'PBKDF2',
      definition:
        'A slow key derivation function that repeats a hash many times, so each password guess costs real time.'
    },
    {
      id: 'salt',
      term: 'salt',
      definition: 'A random value stored next to a password hash, so two equal passwords give different hashes.'
    },
    {
      id: 'hkdf',
      term: 'HKDF',
      definition:
        'A fast key derivation function that splits one strong secret into several keys, built on HMAC (a keyed hash that proves who wrote a message).'
    }
  ],
  sections: [
    {
      id: 'slow-on-purpose',
      title: 'Slow on purpose',
      conceptIds: ['password-hashing'],
      blocks: [
        {
          type: 'p',
          text: 'A password is short and guessable, so it cannot lock anything directly. A [[kdf|key derivation function]] turns it into a key first. For passwords that function has to be slow: [[pbkdf2|PBKDF2]] repeats its hash 600,000 times, so every guess costs an attacker real time. A [[salt]] stored next to the result makes two equal passwords hash differently.'
        },
        {
          type: 'code',
          title: 'Stretching a password',
          lang: 'python',
          runnable: 'python',
          code: "import hashlib, os\npassword = b'correct horse'\nrandom_salt = os.urandom(16)\nstored_hash = hashlib.pbkdf2_hmac('sha256', password, random_salt, 600_000)\nprint(len(stored_hash))",
          expectedOutput: '32\n'
        }
      ]
    },
    {
      id: 'one-secret-many-keys',
      title: 'One secret, many keys',
      conceptIds: ['key-derivation'],
      blocks: [
        {
          type: 'p',
          text: 'Once you hold one strong secret, you often need several keys from it: one to encrypt, one to sign. [[hkdf|HKDF]] does this fast, because its input is already hard to guess. Each key gets its own `info` label, and a different label gives an unrelated key.'
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'A fast function on a password',
          text: 'HKDF on a raw password gives no protection: an attacker who steals the output tries billions of guesses a second. Stretch the password with PBKDF2 first.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: 'A sign-up service stores sha256(email + password) for each customer, and a table of two million rows leaks. What makes those passwords quick to recover?',
          options: [
            'The hash is fast, so each guess costs almost nothing',
            'The email acts as a salt, so nothing is wrong',
            'sha256 output is too short to be secure'
          ],
          answer: 0,
          explain:
            'A fast hash lets an attacker test guesses at full speed. The email is a weak, guessable salt, and the output length is not the problem.',
          conceptId: 'password-hashing'
        },
        derivedKeysCheck,
        {
          type: 'explainback',
          conceptId: 'key-derivation',
          prompt:
            'Explain to a teammate why a password goes through PBKDF2 while a random session secret only needs HKDF.',
          rubric: [
            'Says a password is guessable and a random secret is not',
            'Says slowness only matters against guessing'
          ]
        }
      ]
    }
  ]
};
