import { stripTypeScript } from '../../convex/lib/typescriptRuntime';
import { listenForScriptRuns } from './scriptWorkerRuntime';

listenForScriptRuns(stripTypeScript);
