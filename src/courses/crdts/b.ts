import type { Block, Section } from '../../../convex/lib/courseSchema';

type FlowBlock = Extract<Block, { type: 'flow' }>;
type CalloutKind = Extract<Block, { type: 'callout' }>['kind'];

export const paragraph = (text: string): Block => ({ type: 'p', text });
export const h3 = (text: string): Block => ({ type: 'h3', text });
export const ul = (...entries: string[]): Block => ({ type: 'list', items: entries });
export const ol = (...entries: string[]): Block => ({ type: 'list', ordered: true, items: entries });
export const callout = (kind: CalloutKind, title: string, text: string): Block => ({
  type: 'callout',
  kind,
  title,
  text
});
export const code = (lang: string, title: string, source: string, note?: string): Block => ({
  type: 'code',
  lang,
  title,
  code: source.replace(/^\n/, '').replace(/\s+$/, ''),
  ...(note ? { note } : {})
});
export const terms = (...pairs: [string, string][]): Block => ({
  type: 'keyterms',
  terms: pairs.map(([term, def]) => ({ term, def }))
});
export const compare = (caption: string, head: string[], ...rows: string[][]): Block => ({
  type: 'compare',
  caption,
  head,
  rows
});
export const check = (question: string, options: string[], answer: number, explain: string): Block => ({
  type: 'check',
  q: question,
  options,
  answer,
  explain
});
export const flow = (flowFields: Omit<FlowBlock, 'type'>): Block => ({ type: 'flow', ...flowFields });
export const section = (id: string, title: string, ...blocks: Block[]): Section => ({ id, title, blocks });
