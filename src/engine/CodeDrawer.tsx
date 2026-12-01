import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AskLayer } from './AskLayer';
import { FileCode } from 'lucide-react';
import { buildPrompt, CopyButton, registerCodeOpener } from './kit';
import { highlight } from './highlight';
import { allRefs, lineMap } from './codeRegistry';
import { codeReferenceUrl, type CodeReference } from './codeTypes';
import type { AskSelection, CodeRequest } from '../types';

export function CodeDrawer() {
  const [request, setRequest] = useState<CodeRequest | null>(null);
  const [tab, setTab] = useState(0);
  const bodyReference = useRef<HTMLDivElement>(null);
  useEffect(() => {
    registerCodeOpener((nextRequest) => {
      setRequest(nextRequest);
      setTab(0);
    });
    return () => registerCodeOpener(null);
  }, []);
  useEffect(() => {
    if (!request) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRequest(null);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [request]);

  const refs = (request?.ids ?? []).map((id) => allRefs[id]).filter(Boolean) as CodeReference[];
  const activeReference = refs[tab];
  const open = !!request;
  const askInChat = request?.askInChat;
  const askAboutCode = askInChat
    ? (selection: AskSelection) => {
        setRequest(null);
        askInChat(selection);
      }
    : null;
  return (
    <>
      <div className={`cd-scrim ${open ? 'open' : ''}`} onClick={() => setRequest(null)} />
      <aside className={`cd ${open ? 'open' : ''}`} aria-hidden={!open} role="dialog" aria-label="Source code">
        {request && (
          <>
            <div className="cd-head">
              <div className="cd-top">
                <span className="cd-ctx">Source · {request.context}</span>
                <button className="cd-close" onClick={() => setRequest(null)} aria-label="Close">
                  ✕
                </button>
              </div>
              {refs.length > 1 && (
                <div className="cd-tabs">
                  {refs.map((codeReference, index) => (
                    <button key={codeReference.id} className={index === tab ? 'on' : ''} onClick={() => setTab(index)}>
                      {codeReference.symbol}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="cd-body" ref={bodyReference}>
              {activeReference ? (
                <CodeReferenceView codeReference={activeReference} context={request.context} />
              ) : (
                <p className="cd-missing">No source excerpt mapped here yet.</p>
              )}
            </div>
            <AskLayer proseReference={bodyReference} onAsk={askAboutCode} />
          </>
        )}
      </aside>
    </>
  );
}

function CodeReferenceView({ codeReference, context }: { codeReference: CodeReference; context: string }) {
  const lines = useMemo(() => codeReference.code.replace(/\s+$/, '').split('\n'), [codeReference.code]);
  const numbered = useMemo(() => {
    const exact = lineMap[codeReference.id];
    if (exact && exact.length === lines.length)
      return lines.map((line, index) => ({ text: line, number: exact[index] }));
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
      return { text: line, number: lineNumber++ };
    });
  }, [lines, codeReference.startLine, codeReference.endLine]);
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
      <div className="cd-code">
        <table>
          <tbody>
            {numbered.map(({ text, number: lineNumber }, index) => {
              const note = lineNumber !== null ? notes.get(lineNumber) : undefined;
              return (
                <React.Fragment key={index}>
                  <tr className={lineNumber === null ? 'elide' : note ? 'noted' : ''}>
                    <td className="ln">{lineNumber ?? '⋮'}</td>
                    <td>{lineNumber === null ? '// …' : highlight(text, codeReference.lang)}</td>
                  </tr>
                  {note && (
                    <tr className="note">
                      <td className="ln" />
                      <td>↑ {note}</td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
