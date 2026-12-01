import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const SOURCE_EXTENSIONS = ['.ts', '.tsx', '.js'];

const resolveExtensionlessTs = (specifier, context, nextResolve) => {
  if (!specifier.startsWith('.') || /\.[cm]?[jt]sx?$/.test(specifier)) return nextResolve(specifier, context);
  for (const extension of SOURCE_EXTENSIONS) {
    const candidate = new URL(`${specifier}${extension}`, context.parentURL);
    if (existsSync(fileURLToPath(candidate))) return nextResolve(`${specifier}${extension}`, context);
  }
  return nextResolve(specifier, context);
};

const loadTsx = (url, context, nextLoad) => {
  if (url.startsWith('file:') && url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
  if (!url.startsWith('file:') || !url.endsWith('.tsx')) return nextLoad(url, context);
  const source = readFileSync(fileURLToPath(url), 'utf8');
  const compiled = transformSync(source, { loader: 'tsx', jsx: 'automatic', format: 'esm', sourcefile: url });
  return { format: 'module', source: compiled.code, shortCircuit: true };
};

registerHooks({ resolve: resolveExtensionlessTs, load: loadTsx });
