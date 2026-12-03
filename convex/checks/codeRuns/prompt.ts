import { PYODIDE_VERSION } from '../../lib/pythonRuntime';

export const codeRunsPrompt = `# Runnable code

Code runs every runnable block of this module itself, in the same runtimes the reader's Run button
uses, and compares what each printed with its \`expectedOutput\` after normalising line endings and
trailing whitespace. You do not report the runs; leave \`codeRuns\` out of the submission.

- \`python\` blocks run in Pyodide ${PYODIDE_VERSION}, Python 3.14 compiled to WebAssembly. Packages
  Pyodide ships, such as cryptography, pycryptodome or numpy, load from the block's imports. Nothing
  else can be installed. There is no OpenSSL: hashlib has md5, sha1, the sha2 and sha3 families,
  blake2, pbkdf2_hmac and scrypt, and nothing OpenSSL-only such as ripemd160. Threads, subprocesses,
  sockets, input() and files the block did not write do not work.
- \`javascript\` blocks run as the body of an async function in a sandboxed JavaScript engine with
  64 MB of memory. Top-level await, console, timers, TextEncoder, TextDecoder, atob, btoa,
  performance.now, crypto.getRandomValues, crypto.randomUUID and crypto.subtle.digest work. fetch,
  require, process, Buffer, document and window do not exist, so a block cannot reach the network.
- A version in \`variants\` with its own \`runnable\` runs and is compared the same way.
- \`typescript\` versions have no runner yet. Leave \`runnable\` off on them and keep them doing exactly
  what the Python version does.
- Every block must finish within 10 seconds.

Run each block yourself before you submit and copy exactly what it printed into \`expectedOutput\`.

A block that raises in the reader's runtime keeps the module out of the course, however many
rewrites it takes. A block that prints something other than its \`expectedOutput\` fails the module
like any other blocking check.`;
