import schema from '../schema';

import type { MutationCtx } from '../_generated/server';

type StoredRow = Record<string, unknown> & { _id: string; _creationTime: number };

type RangeCondition = { field: string; compare: (fieldValue: unknown) => boolean };

type IndexedTable = {
  indexes: { indexDescriptor: string; fields: string[] }[];
  searchIndexes: { indexDescriptor: string; searchField: string }[];
};

const tableDefinitions = schema.tables as unknown as Record<string, IndexedTable>;

function rankValue(fieldValue: unknown): [number, unknown] {
  if (fieldValue === undefined) return [0, 0];
  if (typeof fieldValue === 'number') return [1, fieldValue];
  return [2, String(fieldValue)];
}

function compareValues(left: unknown, right: unknown): number {
  const [leftRank, leftValue] = rankValue(left);
  const [rightRank, rightValue] = rankValue(right);
  if (leftRank !== rightRank) return leftRank - rightRank;
  if (leftValue === rightValue) return 0;
  return (leftValue as number | string) < (rightValue as number | string) ? -1 : 1;
}

function readIndexFields(table: string, indexName: string): string[] {
  const index = tableDefinitions[table]?.indexes.find((candidate) => candidate.indexDescriptor === indexName);
  if (!index) throw new Error(`No index ${indexName} on ${table}`);
  return [...index.fields, '_creationTime'];
}

function readSearchField(table: string, indexName: string): string {
  const index = tableDefinitions[table]?.searchIndexes.find((candidate) => candidate.indexDescriptor === indexName);
  if (!index) throw new Error(`No search index ${indexName} on ${table}`);
  return index.searchField;
}

export function listSearchWords(text: string): string[] {
  return [...new Set(text.toLowerCase().match(/[a-z0-9_]+/g) ?? [])];
}

function countSearchWords(fieldValue: unknown, words: string[]): number {
  const text = String(fieldValue ?? '').toLowerCase();
  return words.filter((word) => text.includes(word)).length;
}

function buildRange(conditions: RangeCondition[]) {
  const range = {
    eq: (field: string, expected: unknown) =>
      addCondition(field, (fieldValue) => compareValues(fieldValue, expected) === 0),
    gte: (field: string, bound: unknown) => addCondition(field, (fieldValue) => compareValues(fieldValue, bound) >= 0),
    gt: (field: string, bound: unknown) => addCondition(field, (fieldValue) => compareValues(fieldValue, bound) > 0),
    lte: (field: string, bound: unknown) => addCondition(field, (fieldValue) => compareValues(fieldValue, bound) <= 0),
    lt: (field: string, bound: unknown) => addCondition(field, (fieldValue) => compareValues(fieldValue, bound) < 0)
  };
  const addCondition = (field: string, compare: (fieldValue: unknown) => boolean) => {
    conditions.push({ field, compare });
    return range;
  };
  return range;
}

function buildSearch(conditions: RangeCondition[], onQuery: (field: string, query: string) => void) {
  const search = {
    search: (field: string, query: string) => {
      onQuery(field, query);
      return search;
    },
    eq: (field: string, expected: unknown) => {
      conditions.push({ field, compare: (fieldValue) => compareValues(fieldValue, expected) === 0 });
      return search;
    }
  };
  return search;
}

interface FieldMarker {
  fieldName: string;
}

function isFieldMarker(operand: unknown): operand is FieldMarker {
  return typeof operand === 'object' && operand !== null && 'fieldName' in operand;
}

function buildCheck() {
  const readOperand = (row: StoredRow, operand: unknown) => (isFieldMarker(operand) ? row[operand.fieldName] : operand);
  const compare = (left: unknown, right: unknown, isWanted: (order: number) => boolean) => (row: StoredRow) =>
    isWanted(compareValues(readOperand(row, left), readOperand(row, right)));
  return {
    field: (fieldName: string): FieldMarker => ({ fieldName }),
    eq: (left: unknown, right: unknown) => compare(left, right, (order) => order === 0),
    neq: (left: unknown, right: unknown) => compare(left, right, (order) => order !== 0)
  };
}

function buildQuery(readRows: () => StoredRow[], table: string) {
  const conditions: RangeCondition[] = [];
  const filters: ((row: StoredRow) => boolean)[] = [];
  let sortFields = ['_creationTime'];
  let isDescending = false;
  let readRelevance: ((row: StoredRow) => number) | null = null;
  const readMatches = () => {
    const matches = readRows()
      .filter((row) => conditions.every(({ field, compare }) => compare(row[field])))
      .filter((row) => filters.every((keepRow) => keepRow(row)));
    if (readRelevance) {
      const scored = readRelevance;
      return matches.filter((row) => scored(row) > 0).sort((left, right) => scored(right) - scored(left));
    }
    const sorted = matches.sort((left, right) => {
      for (const field of sortFields) {
        const order = compareValues(left[field], right[field]);
        if (order !== 0) return order;
      }
      return 0;
    });
    return isDescending ? sorted.reverse() : sorted;
  };
  const builder = {
    withIndex: (indexName: string, describeRange?: (range: ReturnType<typeof buildRange>) => unknown) => {
      sortFields = readIndexFields(table, indexName);
      describeRange?.(buildRange(conditions));
      return builder;
    },
    withSearchIndex: (indexName: string, describeSearch: (search: ReturnType<typeof buildSearch>) => unknown) => {
      const searchField = readSearchField(table, indexName);
      describeSearch(
        buildSearch(conditions, (field, query) => {
          if (field !== searchField) throw new Error(`Search index ${indexName} does not search ${field}`);
          const words = listSearchWords(query);
          readRelevance = (row) => countSearchWords(row[field], words);
        })
      );
      return builder;
    },
    filter: (describeFilter: (check: ReturnType<typeof buildCheck>) => (row: StoredRow) => boolean) => {
      filters.push(describeFilter(buildCheck()));
      return builder;
    },
    order: (direction: 'asc' | 'desc') => {
      isDescending = direction === 'desc';
      return builder;
    },
    collect: async () => readMatches(),
    take: async (limit: number) => readMatches().slice(0, limit),
    first: async () => readMatches()[0] ?? null,
    unique: async () => {
      const matches = readMatches();
      if (matches.length > 1) throw new Error(`More than one row in ${table}`);
      return matches[0] ?? null;
    }
  };
  return builder;
}

function withoutUndefined(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).filter(([, fieldValue]) => fieldValue !== undefined));
}

export function createMemoryDatabase() {
  const tables = new Map<string, Map<string, StoredRow>>();
  const tableNamesByID = new Map<string, string>();
  const deletedStorageIds: string[] = [];
  let clock = 0;
  const readTable = (table: string) => {
    const existing = tables.get(table);
    if (existing) return existing;
    const created = new Map<string, StoredRow>();
    tables.set(table, created);
    return created;
  };
  const readTableOf = (id: string) => readTable(tableNamesByID.get(id) ?? '');
  const storeRow = (table: string, row: StoredRow) => {
    tableNamesByID.set(row._id, table);
    readTable(table).set(row._id, row);
  };
  const db = {
    insert: async (table: string, fields: Record<string, unknown>) => {
      clock += 1;
      const id = `${table}:${clock}`;
      storeRow(table, { ...withoutUndefined(fields), _id: id, _creationTime: clock });
      return id;
    },
    get: async (id: string) => readTableOf(id).get(id) ?? null,
    patch: async (id: string, fields: Record<string, unknown>) => {
      const row = readTableOf(id).get(id);
      if (!row) throw new Error(`Cannot patch missing ${id}`);
      const patched = { ...row, ...fields } as StoredRow;
      readTableOf(id).set(id, withoutUndefined(patched) as StoredRow);
    },
    replace: async (id: string, fields: Record<string, unknown>) => {
      const row = readTableOf(id).get(id);
      if (!row) throw new Error(`Cannot replace missing ${id}`);
      const { _id, _creationTime } = row;
      readTableOf(id).set(id, { ...withoutUndefined(fields), _id, _creationTime });
    },
    delete: async (id: string) => {
      if (!readTableOf(id).delete(id)) throw new Error(`Cannot delete missing ${id}`);
    },
    normalizeId: (table: string, id: string) => (tableNamesByID.get(id) === table ? id : null),
    query: (table: string) => buildQuery(() => [...readTable(table).values()], table)
  };
  const storage = {
    delete: async (storageId: string) => {
      deletedStorageIds.push(storageId);
    }
  };
  const scheduledCalls: { delay: number; functionReference: unknown; functionArguments: unknown }[] = [];
  const scheduler = {
    runAfter: async (delay: number, functionReference: unknown, functionArguments: unknown) => {
      scheduledCalls.push({ delay, functionReference, functionArguments });
      return `scheduled:${scheduledCalls.length}`;
    }
  };
  const runMutation = async () => ({ ok: true });
  const context = { db, storage, scheduler, runMutation } as unknown as MutationCtx;
  const listRows = (table: string) => [...readTable(table).values()];
  const seedRows = (table: string, rows: StoredRow[]) => {
    for (const row of rows) storeRow(table, row);
  };
  return { context, listRows, seedRows, deletedStorageIds, scheduledCalls };
}
