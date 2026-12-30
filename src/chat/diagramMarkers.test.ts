import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stripDiagramMarkers } from './diagramMarkers';

const MARKER = '\u{E200}cite\u{E202}turn0search0\u{E201}';

describe('the text of a chat diagram', () => {
  it('drops web search citation markers from every part and keeps the ids', () => {
    const diagram = stripDiagramMarkers({
      title: `How DNS works ${MARKER}`,
      caption: `From the RFC ${MARKER}`,
      nodes: [
        { id: 'ask', label: `Ask ${MARKER}`, sub: `port 53 ${MARKER}` },
        { id: 'answer', label: 'Answer' }
      ],
      edges: [{ id: 'reply', from: 'ask', to: 'answer', label: `over UDP ${MARKER}` }],
      steps: [{ title: `First ${MARKER}`, text: `The query goes out. ${MARKER}`, nodes: ['ask'], edges: ['reply'] }]
    });
    assert.deepEqual(diagram, {
      title: 'How DNS works',
      caption: 'From the RFC',
      nodes: [
        { id: 'ask', label: 'Ask', sub: 'port 53' },
        { id: 'answer', label: 'Answer', sub: undefined }
      ],
      edges: [{ id: 'reply', from: 'ask', to: 'answer', label: 'over UDP' }],
      steps: [{ title: 'First', text: 'The query goes out.', nodes: ['ask'], edges: ['reply'] }]
    });
  });
});
