import { CodeXml } from 'lucide-react';

import type { CodeDiagramParty } from '../../convex/lib/types';

interface CodeSequencePartyProps {
  party: CodeDiagramParty;
  onOpenCode: () => void;
}

export const CodeSequenceParty = ({ party, onOpenCode }: CodeSequencePartyProps) => (
  <div className="sequence-party-cell">
    <div className="sequence-party">
      <span className="sequence-party-label">{party.label}</span>
      {party.sub !== undefined && <span className="sequence-party-sub">{party.sub}</span>}
      {(party.code?.length ?? 0) > 0 && (
        <button
          type="button"
          className="sequence-code-button"
          aria-label={`Show the code for ${party.label}`}
          title={`Show the code for ${party.label}`}
          onClick={onOpenCode}
        >
          <span className="sequence-code-button-ring">
            <CodeXml aria-hidden />
          </span>
        </button>
      )}
    </div>
  </div>
);
