import { FileCode } from 'lucide-react';
import { useMemo } from 'react';

import { CodeLinesTable } from './CodeLinesTable';
import { lineMap } from './codeRegistry';
import { codeReferenceUrl } from './codeTypes';
import { buildPrompt, CopyButton } from './kit';

import type { CodeReference } from './codeTypes';

interface CodeReferenceViewProps {
  codeReference: CodeReference;
  context: string;
}

function numberReferenceLines(codeReference: CodeReference, lines: string[]) {
  const exact = lineMap[codeReference.id];
  if (exact && exact.length === lines.length) return lines.map((line, index) => ({ text: line, number: exact[index] }));
  let lineNumber = codeReference.startLine;
  const elisions = lines.filter((line) => line.trim() === '// …').length;
  const shown = lines.length - elisions;
  const gap = elisions ? Math.max(0, codeReference.endLine - codeReference.startLine + 1 - shown) : 0;
  const linesPerElision = elisions ? Math.floor(gap / elisions) : 0;
  return lines.map((line) => {
    if (line.trim() === '// …') {
      lineNumber += linesPerElision;
      return { text: line, number: null as number | null };
    }
    const number = lineNumber;
    lineNumber += 1;
    return { text: line, number };
  });
}

export const CodeReferenceView = ({ codeReference, context }: CodeReferenceViewProps) => {
  const numbered = useMemo(
    () => numberReferenceLines(codeReference, codeReference.code.replace(/\s+$/, '').split('\n')),
    [codeReference]
  );
  const notes = new Map((codeReference.notes ?? []).map((note) => [note.line, note.text]));
  const repoName = codeReference.repo.includes('/') ? codeReference.repo : `get-convex/${codeReference.repo}`;
  const prompt = () =>
    buildPrompt(
      repoName,
      [`${repoName} source`, context, codeReference.symbol],
      `This is real code from ${repoName} (${codeReference.path}, lines ${codeReference.startLine}-${codeReference.endLine}). In the course it is: ${codeReference.summary}\n\nWalk me through it line by line, explain how it connects to the rest of the system, and what would break if it were written differently.\n\n\`\`\`${codeReference.lang}\n${codeReference.code}\n\`\`\``
    );
  return (
    <>
      <div>
        <div className="cd-title">{codeReference.title}</div>
        <div className="cd-path">
          <a href={codeReferenceUrl(codeReference)} target="_blank" rel="noreferrer">
            {codeReference.repo}/{codeReference.path}#L{codeReference.startLine}-L{codeReference.endLine}
          </a>{' '}
          · <code>{codeReference.symbol}</code>
        </div>
      </div>
      <p className="cd-summary">{codeReference.summary}</p>
      <div className="cd-explain">
        {codeReference.explain.split(/\n\n+/).map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
      <div className="cd-actions">
        <CopyButton label="Copy as a prompt for Claude" get={prompt} />
        <CopyButton label="Copy raw code" icon={FileCode} get={() => codeReference.code} />
      </div>
      <CodeLinesTable lines={numbered} notes={notes} lang={codeReference.lang} />
    </>
  );
};
