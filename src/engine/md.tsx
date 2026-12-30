import { Link } from '@farm.js/core/client';
import { BookOpen } from 'lucide-react';

import { readMarkdownSegments } from '../../convex/lib/fencedCode';
import { CodeRunner } from './CodeRunner';
import { DefinitionMark } from './DefinitionMark';
import { highlight } from './highlight';
import { readInlineTokens } from '../../convex/lib/inlineTokens';
import { readProseBlocks } from './proseBlocks';
import { ScriptText } from './ScriptText';
import { TermMark } from './TermMark';

import type { CodeSegment, ProseBlock } from '../types';
import type { InlineToken } from '../../convex/lib/types';

function isAppPath(href: string): boolean {
  return href.startsWith('/');
}

function InlineBit({ token }: { token: InlineToken }) {
  switch (token.kind) {
    case 'code':
      return (
        <code className="ic">
          <ScriptText text={token.text} />
        </code>
      );
    case 'term':
      return <TermMark termId={token.termId} display={token.text} />;
    case 'definition':
      return <DefinitionMark display={token.text} definition={token.definition} />;
    case 'citation':
      return (
        <sup className="cite-mark" aria-hidden>
          ◦
        </sup>
      );
    case 'bold':
      return (
        <strong>
          <Inline text={token.text} />
        </strong>
      );
    case 'emphasis':
      return (
        <em>
          <Inline text={token.text} />
        </em>
      );
    case 'link':
      if (isAppPath(token.href))
        return (
          <Link className="course-cite-link" href={token.href}>
            <BookOpen size={13} aria-hidden />
            {token.text}
          </Link>
        );
      return (
        <a href={token.href} target="_blank" rel="noreferrer">
          {token.text}
        </a>
      );
    default:
      return <ScriptText text={token.text} />;
  }
}

export function Inline({ text }: { text: string }) {
  return (
    <>
      {readInlineTokens(text).map((token, index) => (
        <InlineBit key={index} token={token} />
      ))}
    </>
  );
}

function CodeSegmentView({ segment }: { segment: CodeSegment }) {
  if (segment.runnable && segment.isClosed)
    return (
      <div className="md-runner">
        <CodeRunner key={segment.text} language={segment.runnable} lang={segment.language} code={segment.text} />
      </div>
    );
  return (
    <pre className="md-code">
      <code>{highlight(segment.text, segment.language)}</code>
    </pre>
  );
}

export function Markdown({ text }: { text: string }) {
  return (
    <>
      {readMarkdownSegments(text).map((segment, segmentIndex) =>
        segment.kind === 'code' ? (
          <CodeSegmentView key={segmentIndex} segment={segment} />
        ) : (
          <Prose key={segmentIndex} text={segment.text} />
        )
      )}
    </>
  );
}

function ProseBlockView({ block }: { block: ProseBlock }) {
  if (block.kind === 'heading')
    return (
      <h4 className="md-heading">
        <Inline text={block.text} />
      </h4>
    );
  if (block.kind === 'paragraph')
    return (
      <p>
        <Inline text={block.text} />
      </p>
    );
  if (block.kind === 'table')
    return (
      <div className="md-table-wrap">
        <table className="md-table">
          {block.header && (
            <thead>
              <tr>
                {block.header.map((cell, cellIndex) => (
                  <th key={cellIndex}>
                    <Inline text={cell} />
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>
                    <Inline text={cell} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  const listEntries = block.entries.map((entry, entryIndex) => (
    <li key={entryIndex}>
      <Inline text={entry} />
    </li>
  ));
  if (block.kind === 'unordered') return <ul>{listEntries}</ul>;
  return <ol start={block.start === 1 ? undefined : block.start}>{listEntries}</ol>;
}

function Prose({ text }: { text: string }) {
  return (
    <>
      {readProseBlocks(text).map((block, blockIndex) => (
        <ProseBlockView key={blockIndex} block={block} />
      ))}
    </>
  );
}
