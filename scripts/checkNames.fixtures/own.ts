export interface Settings {
  cfg: string;
}

export function describe(e: number) {
  const msg = `value ${e}`;
  try {
    return { tmp: msg };
  } catch (err) {
    return { tmp: String(err) };
  }
}

export const doubled = [1, 2].map((x) => x * 2);

export const counts = [1, 2].map((n) => n + 1);

const record = { idx: 1 };

export const { idx } = record;

export const copied = { idx: record.idx };

export const unused = [1, 2].map((_) => 0);
