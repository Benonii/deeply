import { Inline } from './md';

import type { ExplainBackBlockData, LearningHost } from '../types';

interface ExplainBackRowProps {
  host: LearningHost;
  block: ExplainBackBlockData;
  subjectId: string;
}

export const ExplainBackRow = ({ host, block, subjectId }: ExplainBackRowProps) => (
  <div className="learn-row reveal">
    <div className="learn-row-text">
      <span className="learn-row-title">Explain it back</span>
      <span className="learn-row-note">
        <Inline text={block.prompt} />
      </span>
    </div>
    <button type="button" className="btn ghost learn-row-button" onClick={() => host.postExplainBack(subjectId)}>
      Answer in the chat
    </button>
  </div>
);
