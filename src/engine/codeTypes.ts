export const SHAS = {
  'convex-backend': '95d8719cb6931cd2322453bb900dfcd5a732fe81',
  'convex-js': '322c39518794e588845caee90ee77fad6ebda8ba'
} as const;

export type Repo = keyof typeof SHAS;

export type CodeReference = {
  id: string;
  title: string;
  repo: Repo | string;
  sha?: string;
  path: string;
  startLine: number;
  endLine: number;
  symbol: string;
  lang: string;
  summary: string;
  explain: string;
  notes?: { line: number; text: string }[];
  code: string;
};

export function codeReferenceUrl(codeReference: CodeReference) {
  const lines = `#L${codeReference.startLine}-L${codeReference.endLine}`;
  if (codeReference.repo in SHAS)
    return `https://github.com/get-convex/${codeReference.repo}/blob/${codeReference.sha ?? SHAS[codeReference.repo as Repo]}/${codeReference.path}${lines}`;
  return `https://github.com/${codeReference.repo}/blob/${codeReference.sha ?? 'HEAD'}/${codeReference.path}${lines}`;
}
