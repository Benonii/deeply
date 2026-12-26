import { z } from 'zod';
import { ConceptID, KEBAB_ID } from './conceptMapSchema';
import { lintQuizList } from './quizList';

export const RunnableLanguage = z.enum(['python', 'javascript', 'typescript']);

export const CodeVariant = z.object({
  lang: z.string().describe('the language name, like typescript, sql or bash'),
  code: z.string(),
  runnable: RunnableLanguage.optional().describe('set to run this version in the browser'),
  expectedOutput: z.string().optional().describe('exact stdout this version prints')
});
export type CodeVariant = z.infer<typeof CodeVariant>;

export const Tone = z.enum(['yellow', 'red', 'purple', 'plain']);

export const GlossaryTerm = z.object({
  id: z.string().regex(KEBAB_ID).describe('the key used in [[id]] and [[id|display]] marks'),
  term: z.string().min(1).describe('the canonical industry term'),
  definition: z.string().min(1).describe('one plain sentence'),
  taughtIn: z.string().optional().describe('module id that teaches it, when not this module'),
  taughtInParent: z
    .string()
    .optional()
    .describe('in a sub-course: the parent course module id that taught it, so the reader links back there')
});
export type GlossaryTerm = z.infer<typeof GlossaryTerm>;

export const FlowNode = z.object({
  id: z.string(),
  label: z.string().describe('2-3 words'),
  sub: z.string().optional().describe('short monospace subtitle, <= 26 chars'),
  col: z.number().int().min(0).max(4).optional(),
  row: z.number().int().min(0).max(4).optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  w: z.number().optional(),
  h: z.number().optional(),
  tone: Tone.optional(),
  code: z.array(z.string()).optional().describe('ids of codeRefs that implement this node')
});

export const FlowEdge = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  label: z.string().optional().describe('<= 3 words'),
  code: z.array(z.string()).optional()
});

export const ReaderQuestion = z.object({
  question: z.string().min(1).describe('a question the code answers, like which part never sees the key unlocked'),
  answer: z.string().min(1).describe('1 to 5 words, using the names the diagram shows')
});

export const ReaderQuestions = z
  .array(ReaderQuestion)
  .min(3)
  .max(5)
  .describe('3 to 5 questions a reader who sees only the diagram and its step text can answer');

export const FlowStep = z.object({
  title: z.string(),
  text: z.string().describe('2-4 sentences explaining exactly what happens at this step'),
  nodes: z.array(z.string()).optional(),
  edges: z.array(z.string()).optional()
});

export const VideoBlock = z.object({
  type: z.literal('video'),
  youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  title: z.string().min(1),
  channel: z.string().min(1),
  startSec: z.number().int().min(0),
  endSec: z.number().int().min(0),
  conceptId: ConceptID
});

export const ArticleBlock = z.object({
  type: z.literal('article'),
  url: z.url(),
  title: z.string().min(1),
  site: z.string().min(1),
  conceptId: ConceptID,
  minutes: z.number().int().min(1)
});

export const ExplainBackBlock = z.object({
  type: z.literal('explainback'),
  conceptId: ConceptID,
  prompt: z.string().min(1),
  rubric: z
    .array(z.string().min(1))
    .min(1)
    .max(5)
    .describe(
      'points a passing answer must make, each one something a full answer to the prompt includes. The learner never sees them'
    )
});

export const TOP_LEVEL_PARTY = '<module>';

const LineRange = z
  .tuple([z.number().int().min(1), z.number().int().min(1)])
  .describe('first and last line, 1-based, both included');

const ByLanguage = <Entry extends z.ZodType>(entrySchema: Entry) =>
  z.record(z.string(), entrySchema).describe('keyed by the block lang and each variant lang');

export const LogicName = z.object({
  plain: z.string().min(1).describe('the plain name the reader sees, like key service'),
  identifier: z.string().min(1).describe('the name in the code, like ToyKMS')
});

export const LogicHold = z.object({
  claim: z.string().min(1).describe('a fact shown to the reader'),
  check: ByLanguage(z.string().min(1)).describe('per language, an expression that is true right after the step')
});

export const LogicStep = z.object({
  title: z.string().min(1).describe('2-7 words'),
  text: z.string().min(1).describe('1-3 short sentences in plain words'),
  lines: ByLanguage(z.array(LineRange).min(1)).describe('per language, the line ranges this step covers'),
  skippable: z.literal(true).optional().describe('helpers the idea does not depend on'),
  prints: z.string().optional().describe('exact stdout of this step; absent means it prints nothing'),
  holds: z.array(LogicHold).optional()
});

export const LogicPartyCode = z.object({
  symbol: z.string().min(1).describe('the class, function or method defined in these lines'),
  title: z.string().min(1),
  summary: z.string().min(1).describe('one line'),
  lines: ByLanguage(LineRange),
  notes: ByLanguage(z.array(z.object({ line: z.number().int().min(1), text: z.string().min(1) }))).optional()
});

export const LogicParty = z.object({
  id: z.string().min(1),
  label: z.string().min(1).describe('1-4 words'),
  sub: z.string().optional(),
  identifier: z
    .string()
    .min(1)
    .describe(`the class or object in the code, or ${TOP_LEVEL_PARTY} for the top-level code`),
  code: z.array(LogicPartyCode).optional().describe('code the reader can open from this party')
});

export const LogicMessage = z.object({
  id: z.string().min(1),
  from: z.string().min(1).describe('party id'),
  to: z.string().min(1).describe('party id'),
  label: z.string().min(1),
  step: z.number().int().min(1).describe('1-based step number'),
  lines: ByLanguage(LineRange).describe('per language, the lines that send it'),
  calls: z.string().optional().describe('the symbol of the target party it calls')
});
export type LogicMessage = z.infer<typeof LogicMessage>;

export const CodeLogic = z.object({
  goal: z.string().min(1).describe('one sentence: what the sample proves'),
  names: z.array(LogicName),
  steps: z.array(LogicStep).min(3).max(7).describe('in run order'),
  diagram: z
    .object({
      parties: z.array(LogicParty).min(2).max(4),
      messages: z.array(LogicMessage),
      readerQuestions: ReaderQuestions.optional()
    })
    .optional()
});
export type CodeLogic = z.infer<typeof CodeLogic>;

export const CheckBlock = z.object({
  type: z.literal('check'),
  q: z.string(),
  options: z.array(z.string()).min(2).max(5),
  answer: z.number().int().min(0),
  explain: z.string(),
  conceptId: ConceptID.optional().describe('required in schemaVersion 2')
});

export const Block = z.discriminatedUnion('type', [
  z.object({ type: z.literal('p'), text: z.string() }),
  z.object({ type: z.literal('h3'), text: z.string() }),
  z.object({ type: z.literal('list'), ordered: z.boolean().optional(), items: z.array(z.string()) }),
  z.object({
    type: z.literal('callout'),
    kind: z.enum(['insight', 'warn', 'deep', 'analogy', 'rule']),
    title: z.string().optional(),
    text: z.string()
  }),
  z.object({ type: z.literal('keyterms'), terms: z.array(z.object({ term: z.string(), def: z.string() })) }),
  z.object({
    type: z.literal('compare'),
    caption: z.string().optional(),
    head: z.array(z.string()),
    rows: z.array(z.array(z.string()))
  }),
  z.object({
    type: z.literal('code'),
    title: z.string().optional(),
    lang: z.string(),
    code: z.string(),
    note: z.string().optional(),
    runnable: RunnableLanguage.optional().describe('set to run this block in the browser'),
    expectedOutput: z.string().optional().describe('exact stdout the block prints'),
    variants: z
      .array(CodeVariant)
      .optional()
      .describe('the same sample in other languages, shown as language tabs; lang and code above are the first tab'),
    logic: CodeLogic.optional().describe('required from 16 lines: the steps every view of this sample shows')
  }),
  z.object({
    type: z.literal('flow'),
    title: z.string(),
    height: z.number().optional(),
    caption: z.string().optional(),
    nodes: z.array(FlowNode).min(2).max(9),
    edges: z.array(FlowEdge),
    steps: z.array(FlowStep).min(3).max(9),
    readerQuestions: ReaderQuestions.optional()
  }),
  CheckBlock,
  VideoBlock,
  ArticleBlock,
  ExplainBackBlock
]);
export type Block = z.infer<typeof Block>;
export type CodeBlock = Extract<Block, { type: 'code' }>;

export const Section = z.object({
  id: z.string(),
  title: z.string(),
  blocks: z.array(Block).min(1),
  conceptIds: z.array(ConceptID).optional()
});
export type Section = z.infer<typeof Section>;

export const ModuleQuizQuestion = CheckBlock.omit({ type: true }).extend({
  id: z.string().regex(KEBAB_ID).describe('a short name, unique in this module'),
  sectionId: z.string().describe('the section that teaches the answer')
});
export type ModuleQuizQuestion = z.infer<typeof ModuleQuizQuestion>;

export const PageQuote = z.object({
  page: z.number().int().min(1).describe('counted from the first page of the file'),
  quote: z.string().min(1),
  isChecked: z.boolean().describe('false when the page is a scan with no stored text to compare with')
});
export type PageQuote = z.infer<typeof PageQuote>;

export const ModulePack = z.object({
  id: z.string(),
  n: z.number().int(),
  title: z.string(),
  kicker: z.string(),
  minutes: z.number(),
  summary: z.string(),
  sections: z.array(Section).min(1),
  quiz: z.array(ModuleQuizQuestion).min(1).optional().describe('the questions of the final quiz'),
  schemaVersion: z.literal(2).optional().describe('absent means version 1'),
  conceptIds: z.array(ConceptID).optional().describe('new concepts this module teaches, in teaching order'),
  glossary: z.array(GlossaryTerm).optional().describe('terms this module introduces'),
  pageQuotes: z
    .record(z.string(), PageQuote)
    .optional()
    .describe('set by Deeply for a course built from a PDF: the page behind each [^id] mark')
});
export type ModulePack = z.infer<typeof ModulePack>;

export const Challenge = z.object({
  id: z.string(),
  topic: z.string(),
  difficulty: z.number().int().min(1).max(3),
  type: z.enum(['mcq', 'predict', 'bug']),
  q: z.string(),
  code: z.string().optional(),
  options: z.array(z.string()).min(2).max(5),
  answer: z.number().int().min(0),
  explain: z.string(),
  boss: z.boolean().optional(),
  conceptId: ConceptID.optional().describe('required in schemaVersion 2')
});
export type Challenge = z.infer<typeof Challenge>;

export const Brand = z.object({
  name: z.string().describe('display name, e.g. "Convex" or "CRDTs"'),
  colors: z.object({
    bg: z.string(),
    surface: z.string(),
    surface2: z.string(),
    fg: z.string(),
    fg2: z.string(),
    muted: z.string(),
    line: z.string(),
    accent: z.string().describe('primary brand color'),
    accent2: z.string(),
    accent3: z.string(),
    onAccent: z.string().describe('text color on accent')
  }),
  fonts: z.object({
    display: z.string().describe('Google Fonts family name'),
    body: z.string(),
    mono: z.string()
  }),
  shader: z.object({ kind: z.enum(['mesh', 'grain', 'dither']), colors: z.array(z.string()).min(2).max(5) }).optional(),
  logoSvg: z.string().optional().describe('inline SVG markup, square viewBox'),
  source: z.string().optional().describe('where the brand came from (URL of brand guidelines) or "designed"')
});
export type Brand = z.infer<typeof Brand>;

export const CodeReferenceSchema = z.object({
  id: z.string(),
  title: z.string(),
  repo: z.string().describe('owner/name'),
  sha: z.string(),
  path: z.string(),
  startLine: z.number().int(),
  endLine: z.number().int(),
  symbol: z.string(),
  lang: z.string(),
  summary: z.string(),
  explain: z.string(),
  notes: z.array(z.object({ line: z.number().int(), text: z.string() })).optional(),
  code: z.string()
});
export type CodeReferencePack = z.infer<typeof CodeReferenceSchema>;

export const CourseKind = z.enum(['concept', 'repo', 'pdf']);
export type CourseKind = z.infer<typeof CourseKind>;

export const CourseMeta = z.object({
  id: z.string(),
  title: z.string().describe('e.g. "CRDTs, Deeply"'),
  tagline: z.string(),
  summary: z.string(),
  kind: CourseKind,
  brand: Brand,
  challenges: z.array(Challenge),
  codeRefs: z.record(z.string(), CodeReferenceSchema).optional(),
  schemaVersion: z.literal(2).optional().describe('absent means version 1')
});
export type CourseMeta = z.infer<typeof CourseMeta>;

export const CoursePack = CourseMeta.extend({ modules: z.array(ModulePack).min(1) });
export type CoursePack = z.infer<typeof CoursePack>;

export function lintModule(pack: ModulePack, codeReferenceIds: Set<string> = new Set()): string[] {
  const errs: string[] = [];
  for (const section of pack.sections)
    for (const block of section.blocks) {
      if (block.type === 'check' && block.answer >= block.options.length)
        errs.push(`${pack.id}/${section.id}: check answer out of range`);
      if (block.type === 'flow') {
        const ids = new Set(block.nodes.map((node) => node.id));
        const eids = new Set(block.edges.map((edge) => edge.id));
        for (const flowEdge of block.edges)
          if (!ids.has(flowEdge.from) || !ids.has(flowEdge.to))
            errs.push(`${pack.id}/${section.id}: flow "${block.title}" edge ${flowEdge.id} references unknown node`);
        for (const step of block.steps) {
          for (const nodeID of step.nodes ?? [])
            if (!ids.has(nodeID)) errs.push(`${pack.id}/${section.id}: flow step references unknown node ${nodeID}`);
          for (const edgeID of step.edges ?? [])
            if (!eids.has(edgeID)) errs.push(`${pack.id}/${section.id}: flow step references unknown edge ${edgeID}`);
        }
        for (const flowNode of block.nodes) {
          if (flowNode.x === undefined && (flowNode.col === undefined || flowNode.row === undefined))
            errs.push(`${pack.id}/${section.id}: node ${flowNode.id} has no position`);
          for (const codeReferenceID of flowNode.code ?? [])
            if (!codeReferenceIds.has(codeReferenceID)) errs.push(`${pack.id}: unknown code ref ${codeReferenceID}`);
        }
        const cells = new Set<string>();
        for (const gridNode of block.nodes)
          if (gridNode.col !== undefined) {
            const cellKey = `${gridNode.col},${gridNode.row}`;
            if (cells.has(cellKey)) errs.push(`${pack.id}/${section.id}: two nodes share grid cell ${cellKey}`);
            cells.add(cellKey);
          }
      }
      if (block.type === 'compare')
        for (const row of block.rows)
          if (row.length !== block.head.length)
            errs.push(`${pack.id}/${section.id}: compare row has ${row.length} cells, header has ${block.head.length}`);
    }
  return [...errs, ...lintQuizList(pack)];
}
