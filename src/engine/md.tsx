import { DefinitionMark } from './DefinitionMark';
import { readInlineTokens } from './inlineTokens';
import { readProseBlocks } from './proseBlocks';
import { ScriptText } from './ScriptText';
import { TermMark } from './TermMark';

import type { InlineToken, MarkdownSegment, ProseBlock } from '../types';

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
          <ScriptText text={token.text} />
        </strong>
      );
    case 'emphasis':
      return (
        <em>
          <ScriptText text={token.text} />
        </em>
      );
    case 'link':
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

const FENCED_CODE = /```([\w-]*)[ \t]*\n?([\s\S]*?)(?:```|$)/g;

function splitFencedCode(text: string): MarkdownSegment[] {
  const segments: MarkdownSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(FENCED_CODE)) {
    if (match.index > last) segments.push({ kind: 'prose', text: text.slice(last, match.index) });
    segments.push({ kind: 'code', text: match[2].replace(/\s+$/, '') });
    last = match.index + match[0].length;
  }
  if (last < text.length) segments.push({ kind: 'prose', text: text.slice(last) });
  return segments;
}

export function Markdown({ text }: { text: string }) {
  return (
    <>
      {splitFencedCode(text).map((segment, segmentIndex) =>
        segment.kind === 'code' ? (
          <pre key={segmentIndex} className="md-code">
            <code>{segment.text}</code>
          </pre>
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
