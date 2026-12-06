import type { ModulePack } from '../../lib/courseSchema';
import type { DiagramRubric } from '../validators';

const flowPack: ModulePack = {
  id: 'oauth-basics',
  n: 1,
  title: 'OAuth basics',
  kicker: 'Who talks to whom',
  minutes: 8,
  summary: 'The app never sees your password.',
  sections: [
    {
      id: 'flow',
      title: 'The flow',
      blocks: [
        {
          type: 'flow',
          title: 'Sign in with Google',
          nodes: [
            { id: 'browser', label: 'Browser', col: 0, row: 0 },
            { id: 'app', label: 'Server', sub: 'PhotoPrint', col: 1, row: 0 },
            { id: 'google', label: 'Google', col: 2, row: 0 },
            { id: 'cache', label: 'Token cache', col: 1, row: 1 }
          ],
          edges: [
            { id: 'redirect', from: 'app', to: 'browser', label: 'redirect' },
            { id: 'login', from: 'browser', to: 'google', label: 'login' },
            { id: 'token', from: 'app', to: 'google', label: 'code' },
            { id: 'refresh', from: 'app', to: 'google', label: 'refresh' }
          ],
          steps: [
            {
              title: 'Send away',
              text: 'The server redirects the browser.',
              nodes: ['app', 'browser'],
              edges: ['redirect']
            },
            {
              title: 'Approve',
              text: "You approve on [[google-login|Google's own login page]].",
              nodes: ['browser', 'google'],
              edges: ['login']
            },
            { title: 'Trade', text: 'The server trades the code for a token.', edges: ['token'] }
          ],
          readerQuestions: [
            { question: 'Where do you type your password?', answer: 'Google' },
            { question: 'Who trades the code?', answer: 'Server' },
            { question: 'Who sends the redirect?', answer: 'Server' }
          ]
        }
      ]
    }
  ]
};

export const diagramHelpsExamples = {
  flowPack,
  goodScores: { oneIdeaPerStep: 4, plainLabels: 4, stepTextNamesHighlight: 4, nothingUnused: 5 } satisfies DiagramRubric
};
