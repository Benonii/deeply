export const PYTHON_LOCKDOWN_SOURCE = `
import sys

HOST_MODULES = ('js', 'pyodide_js', 'pyodide', '_pyodide', '_pyodide_core')

def is_host_module(name):
    return name.split('.')[0] in HOST_MODULES

for name in [name for name in sys.modules if is_host_module(name)]:
    del sys.modules[name]

class RefuseHostModules:
    def find_spec(self, name, path=None, target=None):
        if is_host_module(name):
            raise ModuleNotFoundError(f"No module named '{name}'")
        return None

sys.meta_path[:] = [RefuseHostModules()] + [
    finder for finder in sys.meta_path if type(finder).__name__ != 'JsFinder'
]
`;

export const PYTHON_SANDBOX_WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const { runInNewContext } = require('node:vm');
const send = (message) => parentPort.postMessage(message);
const quietLoading = { messageCallback: () => {}, errorCallback: () => {} };
const lockJavaScript = () => {
  const functionPrototypes = [
    Function.prototype,
    Object.getPrototypeOf(async function () {}),
    Object.getPrototypeOf(function* () {}),
    Object.getPrototypeOf(async function* () {})
  ];
  for (const prototype of functionPrototypes)
    Object.defineProperty(prototype, 'constructor', { value: undefined, writable: false, configurable: false });
  for (const name of ['binding', '_linkedBinding', 'dlopen', 'getBuiltinModule'])
    delete process[name];
  delete globalThis.eval;
  delete globalThis.require;
};
const loading = (async () => {
  const { loadPyodide } = await import(workerData.pyodideURL);
  const runtime = await loadPyodide({
    indexURL: workerData.indexURL,
    packageCacheDir: workerData.packageCacheDirectory,
    jsglobals: runInNewContext('globalThis')
  });
  runtime.setInterruptBuffer(new Uint8Array(workerData.interruptBuffer));
  runtime.setStdin({ error: true });
  runtime.setStdout({ batched: (text) => send({ kind: 'output', stream: 'stdout', text: text + '\\n' }) });
  runtime.setStderr({ batched: (text) => send({ kind: 'output', stream: 'stderr', text: text + '\\n' }) });
  delete runtime.FS.filesystems.NODEFS;
  delete runtime.mountNodeFS;
  runtime.runPython(workerData.lockdownSource, { globals: runtime.toPy({}) });
  lockJavaScript();
  return runtime;
})();
const readMessage = (error) => (error instanceof Error ? error.message : String(error));
const runSample = async (code) => {
  let runtime;
  try {
    runtime = await loading;
  } catch (error) {
    send({ kind: 'loadFailed', message: readMessage(error) });
    return;
  }
  try {
    await runtime.loadPackagesFromImports(code, quietLoading);
    if (new RegExp(workerData.scryptPattern).test(code)) await runtime.loadPackage('pycryptodome', quietLoading);
    runtime.runPython(workerData.preparationSource, { globals: runtime.toPy({}) });
    send({ kind: 'started' });
    await runtime.runPythonAsync(code, { globals: runtime.toPy({}) });
    send({ kind: 'finished' });
  } catch (error) {
    send({ kind: 'raised', message: readMessage(error) });
  }
};
parentPort.on('message', (code) => void runSample(code));
`;
