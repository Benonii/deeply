import { useAui } from '@assistant-ui/react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { FileText, GraduationCap, Globe } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { SkeletonText } from '../components/SkeletonText';
import { Markdown } from '../engine/md';
import { PaneIcon } from './PaneIcon';
import { useEscapeToClose } from './paneHooks';

import type { BriefView } from '../../convex/lib/types';

export const MAKE_COURSE_FROM_BRIEF = 'Turn this brief into a course.';

interface BriefPaneProps {
  briefId: string;
  isSheet: boolean;
  isClosing: boolean;
  onClose: () => void;
}

function readHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const BriefBody = ({ brief }: { brief: BriefView | null | undefined }) => {
  if (brief === undefined)
    return (
      <div className="brief-body">
        <SkeletonText width="60%" />
        <SkeletonText width="100%" />
        <SkeletonText width="92%" />
      </div>
    );
  if (brief === null) return <p className="cpane-message">This brief is gone.</p>;
  return (
    <article className="brief-body chat-text">
      <h2 className="brief-title">{brief.title}</h2>
      <Markdown text={brief.body} />
      {brief.sources.length > 0 && <h3 className="brief-sources-head">Sources</h3>}
      <ul className="brief-sources">
        {brief.sources.map((source) => (
          <li key={source.url}>
            <a className="chat-source" href={source.url} target="_blank" rel="noreferrer">
              <Globe size={12} aria-hidden />
              <span>{source.title || readHost(source.url)}</span>
            </a>
          </li>
        ))}
      </ul>
    </article>
  );
};

export const BriefPane = ({ briefId, isSheet, isClosing, onClose }: BriefPaneProps) => {
  const brief = useQuery(anyApi.briefs.read, { briefId }) as BriefView | null | undefined;
  const aui = useAui();
  const paneReference = useRef<HTMLElement>(null);
  useEscapeToClose(!isClosing, onClose);
  useEffect(() => {
    paneReference.current?.focus({ preventScroll: true });
  }, []);
  const makeCourse = () => {
    aui.thread().append({ role: 'user', content: [{ type: 'text', text: MAKE_COURSE_FROM_BRIEF }] });
    onClose();
  };
  return (
    <section
      ref={paneReference}
      className={`cpane cpane-diagram cpane-brief ${isSheet ? 'cpane-sheet' : 'cpane-split'} ${isClosing ? 'is-closing' : ''}`}
      tabIndex={-1}
      {...(isSheet ? { role: 'dialog', 'aria-modal': true } : { role: 'region' })}
      aria-label={brief?.title ?? 'Brief'}
    >
      <header className="cpane-head">
        <span className="cpane-mark cpane-mark-diagram" aria-hidden>
          <FileText size={16} strokeWidth={1.75} />
        </span>
        <p className="cpane-diagram-title">{brief?.title ?? 'Brief'}</p>
        <div className="cpane-actions">
          {brief && (
            <button className="btn primary brief-make-course" type="button" onClick={makeCourse}>
              <GraduationCap size={15} strokeWidth={1.75} aria-hidden />
              <span>Make it a course</span>
            </button>
          )}
          <button className="cpane-button" type="button" aria-label="Close the brief" title="Close" onClick={onClose}>
            <PaneIcon name="close" />
          </button>
        </div>
      </header>
      <div className="cpane-read cpane-diagram-body">
        <BriefBody brief={brief} />
      </div>
    </section>
  );
};
