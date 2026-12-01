import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ModulePack } from '../convex/lib/courseSchema.ts';
import type { AuditSource } from './types.ts';

const EXPORT_DIRECTORY_FLAG = '--export-dir';
const OUTPUT_BUFFER_BYTES = 512 * 1024 * 1024;
const DATA_ROW_LIMIT = 10000;

export const readSource = (commandArguments: string[]): AuditSource => {
  const flagIndex = commandArguments.indexOf(EXPORT_DIRECTORY_FLAG);
  if (flagIndex === -1) return { deploymentArguments: commandArguments };
  return {
    exportDirectory: commandArguments[flagIndex + 1],
    deploymentArguments: commandArguments.filter((_, index) => index !== flagIndex && index !== flagIndex + 1)
  };
};

const parseJsonLines = <Row>(text: string): Row[] =>
  text
    .split('\n')
    .filter((line) => line.trim().startsWith('{'))
    .map((line) => JSON.parse(line) as Row);

export const readTable = <Row>(table: string, source: AuditSource): Row[] => {
  if (source.exportDirectory !== undefined)
    return parseJsonLines(readFileSync(join(source.exportDirectory, table, 'documents.jsonl'), 'utf8'));
  const dataArguments = ['convex', 'data', table, '--format', 'jsonl', '--limit', String(DATA_ROW_LIMIT)];
  const printed = execFileSync('npx', [...dataArguments, ...source.deploymentArguments], {
    encoding: 'utf8',
    maxBuffer: OUTPUT_BUFFER_BYTES,
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const rows = parseJsonLines<Row>(printed);
  if (rows.length >= DATA_ROW_LIMIT)
    throw new Error(
      `${table} has ${DATA_ROW_LIMIT} rows or more; run npx convex export and pass ${EXPORT_DIRECTORY_FLAG}`
    );
  return rows;
};

export const isModulePack = (pack: unknown): pack is ModulePack =>
  typeof pack === 'object' &&
  pack !== null &&
  'id' in pack &&
  'sections' in pack &&
  Array.isArray(pack.sections) &&
  pack.sections.every((section: unknown) => typeof section === 'object' && section !== null && 'blocks' in section);
