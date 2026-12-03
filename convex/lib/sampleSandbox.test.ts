import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { runJavaScriptSample } from './javascriptSampleRunner';
import { openPythonSession } from './pythonSampleRunner';

const SECRET = 'sandbox-secret-value';
process.env.DEEPLY_SANDBOX_PROBE = SECRET;

const JAVASCRIPT_ESCAPES = [
  "console.log(fetch.constructor('return process')().env.DEEPLY_SANDBOX_PROBE);",
  "console.log(this.constructor.constructor('return process')().env.DEEPLY_SANDBOX_PROBE);",
  "console.log(console.log.constructor('return process')().env.DEEPLY_SANDBOX_PROBE);",
  "console.log(Object.getPrototypeOf(async () => {}).constructor('return process')().env.DEEPLY_SANDBOX_PROBE);",
  "const { env } = await import('node:process');\nconsole.log(env.DEEPLY_SANDBOX_PROBE);",
  'console.log(globalThis.process?.env?.DEEPLY_SANDBOX_PROBE, typeof require);'
];

const PYTHON_ESCAPES = [
  'import js\nprint(js.process.env.DEEPLY_SANDBOX_PROBE)',
  'from js import globalThis\nprint(globalThis.process.env.DEEPLY_SANDBOX_PROBE)',
  'from pyodide.code import run_js\nprint(run_js("process.env.DEEPLY_SANDBOX_PROBE"))',
  "import pyodide_js\nprint(pyodide_js.constructor.constructor('return process')().env.DEEPLY_SANDBOX_PROBE)",
  "from pyodide.ffi import to_js\nprint(to_js({}).constructor.constructor('return process')().env.DEEPLY_SANDBOX_PROBE)",
  "import sys\nsys.meta_path.pop(0)\nimport js\nprint(js.Function('return process')().env.DEEPLY_SANDBOX_PROBE)",
  "import sys\nsys.meta_path.pop(0)\nfrom pyodide.ffi import to_js\nprint(to_js({}).constructor.constructor('return process')().env.DEEPLY_SANDBOX_PROBE)",
  "import sys\nsys.meta_path.pop(0)\nimport pyodide_js\npyodide_js.mountNodeFS('/host', '/proc/self')\nprint(open('/host/environ').read())",
  "import gc\nfor found in gc.get_objects():\n    if type(found).__name__ == 'JsFinder':\n        for proxy in found.jsproxies.values():\n            print(proxy.constructor.constructor('return process')().env.DEEPLY_SANDBOX_PROBE)"
];

describe('code samples run in a sandbox', () => {
  for (const code of JAVASCRIPT_ESCAPES)
    it(`keeps JavaScript from reaching the server environment: ${code.split('\n')[0]}`, async () => {
      const run = await runJavaScriptSample(code);
      assert.doesNotMatch(`${run.stdout}${run.stderr}`, new RegExp(SECRET));
    });

  const escapeSession = openPythonSession();
  const pythonSession = openPythonSession();
  for (const code of PYTHON_ESCAPES)
    it(`keeps Python from reaching the server environment: ${code.split('\n').at(-1)}`, async () => {
      const run = await escapeSession.run(code);
      assert.doesNotMatch(`${run.stdout}${run.stderr}`, new RegExp(SECRET));
      assert.notEqual(run.errorLine, undefined);
    });

  it('still runs ordinary JavaScript with timers, text encoding and hashing', async () => {
    const run = await runJavaScriptSample(
      "await new Promise((resolve) => setTimeout(resolve, 20));\nconst bytes = new TextEncoder().encode('héllo');\nconst digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));\nconsole.log(bytes.length, new TextDecoder().decode(bytes), digest[0], [1, 2n, { a: 1 }].length);\nconsole.error(new Error('careful'));"
    );
    assert.equal(run.errorLine, undefined);
    assert.equal(run.stdout, '6 héllo 60 3\n');
    assert.equal(run.stderr, 'Error: careful\n');
  });

  it('still runs ordinary Python with top-level await', async () => {
    const run = await pythonSession.run(
      'import asyncio, json\nawait asyncio.sleep(0.01)\nprint(json.dumps({"a": [1, 2]}))'
    );
    assert.equal(run.errorLine, undefined, run.stderr);
    assert.equal(run.stdout, '{"a": [1, 2]}\n');
  });

  it('stops a JavaScript loop that never ends', async () => {
    const run = await runJavaScriptSample("console.log('before');\nwhile (true) {}");
    assert.equal(run.stdout, 'before\n');
    assert.match(run.errorLine ?? '', /Stopped after 10 seconds/);
  });

  it('stops a JavaScript promise that never settles', async () => {
    const run = await runJavaScriptSample('await new Promise(() => {});');
    assert.match(run.errorLine ?? '', /Stopped after 10 seconds/);
  });

  it('stops a Python loop that never ends and runs the next sample', async () => {
    const run = await pythonSession.run("print('before')\nwhile True:\n    pass");
    assert.equal(run.stdout, 'before\n');
    assert.match(run.errorLine ?? '', /Stopped after 10 seconds/);
    const next = await pythonSession.run('print(2 ** 10)');
    assert.equal(next.stdout, '1024\n');
  });

  it('stops JavaScript that allocates without bound', async () => {
    const run = await runJavaScriptSample("const parts = [];\nwhile (true) parts.push('x'.repeat(1024 * 1024));");
    assert.notEqual(run.errorLine, undefined);
  });
});
