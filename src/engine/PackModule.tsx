import type { Block, ModulePack } from '../../convex/lib/courseSchema';
import { findQuizPromptPath } from '../../convex/lib/quiz';
import { ArticleCard } from './ArticleCard';
import { CheckYourselfRow } from './CheckYourselfRow';
import { ExplainBack } from './ExplainBack';
import { ExplainBackRow } from './ExplainBackRow';
import { FLOW_NODE_HEIGHT, FLOW_NODE_WIDTH } from './flowGeometry';
import { measureWidestLabelWord } from './flowLabels';
import { Callout, Check, Code } from './kit';
import { Compare, Copyable, Flow } from './kit';
import { KeyTerms, Section } from './kit';
import { useLearningHost } from './learningHost';
import { useLesson } from './lesson';
import { ModuleLearningActions } from './ModuleLearningActions';
import { Inline } from './md';
import { writeSectionMarkdown } from './sectionMarkdown';
import { readSubjectID } from './subjects';
import { VideoCard } from './VideoCard';

import type { FlowEdge, FlowNode } from '../types';

export function PackModule({ pack }: { pack: ModulePack }) {
  const host = useLearningHost();
  const quizPromptPath = host?.quiz ? findQuizPromptPath(pack) : null;
  return (
    <>
      {pack.sections.map((section) => (
        <Section
          key={section.id}
          id={section.id}
          title={section.title}
          readSource={() => writeSectionMarkdown(section.blocks)}
        >
          {section.blocks.map((block, index) => {
            const blockPath = `${pack.id}/${section.id}/${index}`;
            return (
              <PackBlock
                key={index}
                block={block}
                blockPath={blockPath}
                showsQuizPrompt={blockPath === quizPromptPath}
              />
            );
          })}
        </Section>
      ))}
      {host && <ModuleLearningActions host={host} pack={pack} />}
    </>
  );
}

const ROW_GAP = 132;
const MINIMUM_COLUMN_GAP = 72;
const MAXIMUM_COLUMN_GAP = 116;
const LABEL_CLEARANCE = 28;
const CANVAS_MARGIN = 24;
const MINIMUM_CANVAS_WIDTH = 1000;

export function layoutFlow(
  nodes: (Omit<FlowNode, 'x' | 'y'> & { x?: number; y?: number; col?: number; row?: number })[],
  edges: FlowEdge[],
  minimumCanvasWidth = MINIMUM_CANVAS_WIDTH
) {
  const gridded = nodes.filter((node) => node.x === undefined || node.y === undefined);
  const cols = gridded.map((node) => node.col ?? 0);
  const minimumColumn = Math.min(...cols, 0),
    maximumColumn = Math.max(...cols, 0);
  const span = maximumColumn - minimumColumn;
  const columnGap = Math.min(
    MAXIMUM_COLUMN_GAP,
    Math.max(MINIMUM_COLUMN_GAP, measureWidestLabelWord(edges) + LABEL_CLEARANCE)
  );
  const canvasWidth = Math.max(
    minimumCanvasWidth,
    2 * CANVAS_MARGIN + span * (FLOW_NODE_WIDTH + columnGap) + FLOW_NODE_WIDTH
  );
  const placed: FlowNode[] = nodes.map((node) => {
    if (node.x !== undefined && node.y !== undefined) return node as FlowNode;
    const width = node.w ?? FLOW_NODE_WIDTH;
    const column = node.col ?? 0,
      row = node.row ?? 0;
    const x =
      span === 0
        ? (canvasWidth - width) / 2
        : CANVAS_MARGIN + ((column - minimumColumn) / span) * (canvasWidth - 2 * CANVAS_MARGIN - width);
    return { ...node, w: width, h: node.h ?? FLOW_NODE_HEIGHT, x: Math.round(x), y: 28 + row * ROW_GAP } as FlowNode;
  });
  const bottom = Math.max(...placed.map((node) => node.y + (node.h ?? FLOW_NODE_HEIGHT)));
  return { nodes: placed, width: canvasWidth, height: Math.max(240, bottom + 36) };
}

interface PackBlockProps {
  block: Block;
  blockPath?: string;
  showsQuizPrompt?: boolean;
}

export function PackBlock({ block, blockPath = '', showsQuizPrompt = false }: PackBlockProps) {
  const { recordActivity } = useLesson();
  const host = useLearningHost();
  const subjectID = readSubjectID(block, blockPath);
  switch (block.type) {
    case 'p':
      return (
        <p>
          <Inline text={block.text} />
        </p>
      );
    case 'h3':
      return (
        <h3>
          <Inline text={block.text} />
        </h3>
      );
    case 'list': {
      const listEntries = block.items.map((listEntry, index) => (
        <li key={index}>
          <Inline text={listEntry} />
        </li>
      ));
      return block.ordered ? <ol>{listEntries}</ol> : <ul>{listEntries}</ul>;
    }
    case 'callout':
      return (
        <Callout kind={block.kind} title={block.title}>
          <p>
            <Inline text={block.text} />
          </p>
        </Callout>
      );
    case 'keyterms':
      return <KeyTerms terms={block.terms.map((term) => ({ term: term.term, def: <Inline text={term.def} /> }))} />;
    case 'compare':
      return (
        <Compare
          caption={block.caption}
          head={block.head}
          rows={block.rows.map((row) => row.map((cell, cellIndex) => <Inline key={cellIndex} text={cell} />))}
        />
      );
    case 'code':
      return (
        <Code
          title={block.title}
          lang={block.lang}
          code={block.code}
          note={block.note ? <Inline text={block.note} /> : undefined}
          runnable={block.runnable}
          expectedOutput={block.expectedOutput}
        />
      );
    case 'flow': {
      const { nodes, width, height } = layoutFlow(block.nodes, block.edges);
      return (
        <Flow
          title={block.title}
          nodes={nodes}
          edges={block.edges}
          steps={block.steps}
          width={width}
          height={block.height ?? height}
          caption={block.caption}
        />
      );
    }
    case 'check': {
      if (host?.quiz)
        return showsQuizPrompt ? <CheckYourselfRow quiz={host.quiz} moduleId={blockPath.split('/')[0] ?? ''} /> : null;
      const conceptId = block.conceptId;
      return (
        <Check
          question={block.q}
          options={block.options}
          answer={block.answer}
          explain={block.explain}
          checkId={subjectID}
          onAnswer={
            conceptId
              ? (choice, isCorrect) =>
                  recordActivity({ conceptId, subjectId: subjectID, detail: { kind: 'quizAnswer', choice, isCorrect } })
              : undefined
          }
        />
      );
    }
    case 'video':
      return <VideoCard block={block} subjectId={subjectID} />;
    case 'article':
      return <ArticleCard block={block} subjectId={subjectID} />;
    case 'explainback':
      if (host?.postExplainBack)
        return <ExplainBackRow onAnswer={host.postExplainBack} block={block} subjectId={subjectID} />;
      return <ExplainBack block={block} subjectId={subjectID} />;
    default:
      return (
        <Copyable label="Unsupported block">
          <p className="muted">This block type isn't supported by this version of the app.</p>
        </Copyable>
      );
  }
}
