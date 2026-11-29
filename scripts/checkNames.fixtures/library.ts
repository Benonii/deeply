import { brotliCompressSync, constants } from 'node:zlib';
import { parseArgs } from 'node:util';
import { v } from 'convex/values';
import { defineTable } from 'convex/server';

export const messages = defineTable({ msg: v.string(), ctx: v.optional(v.string()) });

export const shape = v.object({ cfg: v.number() });

export const parsed = parseArgs({ args: ['--verbose'], options: { verbose: { type: 'boolean' } } });

export const compressed = brotliCompressSync('text', { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });

export const isVerbose = parsed.values.verbose === true && process.env.NODE_ENV !== 'test';

export function readSearch(address: URL) {
  return address.searchParams.get('query');
}
