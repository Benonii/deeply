import type { Block, ModulePack } from '../../convex/lib/courseSchema';
import { ArticleCard } from './ArticleCard';
import { ExplainBack } from './ExplainBack';
import { ExplainBackRow } from './ExplainBackRow';
import { layoutFlow } from '../../convex/lib/flowLayout';
import { writePageNumbers } from '../../convex/pdf/pageQuotes';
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

import type React from 'react';

export function PackModule({ pack, completeAction }: { pack: ModulePack; completeAction?: React.ReactNode }) {
  const host = useLearningHost();
  return (
    <>
      {pack.sections.map((section) => (
        <Section
          key={section.id}
          id={section.id}
          title={section.title}
          readSource={() => writeSectionMarkdown(writePageNumbers(section.blocks, pack.pageQuotes))}
        >
          {section.blocks.map((block, index) => (
            <div key={index} className="pack-block" data-block-index={index}>
              <PackBlock block={block} blockPath={`${pack.id}/${section.id}/${index}`} />
            </div>
          ))}
        </Section>
      ))}
      {host && <ModuleLearningActions host={host} pack={pack} completeAction={completeAction} />}
    </>
  );
}

export function PackBlock({ block, blockPath = '' }: { block: Block; blockPath?: string }) {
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
          variants={block.variants}
          logic={block.logic}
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
