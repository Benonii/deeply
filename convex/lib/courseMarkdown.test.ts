import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { codeLogicExamples } from '../checks/codeLogic/examples';
import { quizRepeatsExamples } from '../checks/quizRepeats/examples';
import { writeBlockMarkdown } from './blockMarkdown';
import { writeCourseMarkdown, writeModuleMarkdown } from './courseMarkdown';
import { pythonGeneratorsPack } from './fixtures/pythonGenerators';
import { crdtsCourse } from './retiredCourses/crdts/index';

import type { Block, CoursePack } from './courseSchema';
import type { CourseMarkdownSource, ModuleMarkdownSource } from './types';

function readCourseSource(pack: CoursePack): CourseMarkdownSource {
  return {
    title: pack.title,
    tagline: pack.tagline,
    summary: pack.summary,
    modules: pack.modules.map((modulePack) => ({
      n: modulePack.n,
      title: modulePack.title,
      summary: modulePack.summary,
      status: 'ready',
      pack: modulePack
    }))
  };
}

const blocksByType: {
  [Type in Block['type']]: Extract<Block, { type: Type }>;
} = {
  p: {
    type: 'p',
    text: 'A [[sealed-box|sealed box]] hides the sender[^rfc-9180].'
  },
  h3: { type: 'h3', text: 'Roles' },
  list: { type: 'list', ordered: true, items: ['Seal', 'Store'] },
  callout: {
    type: 'callout',
    kind: 'warn',
    title: 'Mind the nonce',
    text: 'Never reuse it.'
  },
  keyterms: {
    type: 'keyterms',
    terms: [{ term: 'Nonce', def: 'A number used once.' }]
  },
  compare: {
    type: 'compare',
    caption: 'Modes',
    head: ['Mode', 'Use'],
    rows: [['GCM', 'a | b']]
  },
  code: {
    type: 'code',
    title: 'Seal',
    lang: 'python',
    code: 'print(1)',
    runnable: 'python',
    expectedOutput: '1',
    variants: [{ lang: 'typescript', code: 'console.log(1);' }]
  },
  flow: {
    type: 'flow',
    title: 'Request path',
    caption: 'One write.',
    nodes: [
      { id: 'client', label: 'Client' },
      { id: 'server', label: 'Server' }
    ],
    edges: [{ id: 'send', from: 'client', to: 'server' }],
    steps: [
      { title: 'Send', text: 'The client sends.' },
      { title: 'Store', text: 'The server stores.' },
      { title: 'Reply', text: 'The server replies.' }
    ]
  },
  check: {
    type: 'check',
    q: 'Who opens it?',
    options: ['Store', 'Server'],
    answer: 1,
    explain: 'The server.'
  },
  video: {
    type: 'video',
    youtubeId: 'Bzfu83LiEZs',
    title: 'Generators [part 1]',
    channel: 'Tutorials',
    startSec: 0,
    endSec: 90,
    conceptId: 'generator-function'
  },
  article: {
    type: 'article',
    url: 'https://docs.example/howto',
    title: 'Functional HOWTO',
    site: 'docs.example',
    conceptId: 'lazy-evaluation',
    minutes: 25
  },
  explainback: {
    type: 'explainback',
    conceptId: 'iterator',
    prompt: 'Say why a list is not an iterator.',
    rubric: ['Names the list as an iterable']
  }
};

describe('course markdown export', () => {
  it('writes every block type as readable markdown, never an empty string', () => {
    for (const block of Object.values(blocksByType)) assert.notEqual(writeBlockMarkdown(block).trim(), '');
  });

  it('keeps term display words and drops citation marks', () => {
    assert.equal(writeBlockMarkdown(blocksByType.p), 'A sealed box hides the sender.');
  });

  it('escapes text a Markdown viewer would read as a tag or emphasis, and leaves inline code alone', () => {
    assert.equal(
      writeBlockMarkdown({
        type: 'p',
        text: 'Call __next__() at https://<name>.example with `x_y`.'
      }),
      'Call \\_\\_next\\_\\_() at https://\\<name>.example with `x_y`.'
    );
    assert.equal(
      writeBlockMarkdown({
        type: 'keyterms',
        terms: [{ term: 'Infer<typeof v>', def: 'A type.' }]
      }),
      '- **Infer\\<typeof v>**: A type.'
    );
  });

  it('keeps a code sample that holds a fence inside one longer fence', () => {
    const markdown = writeBlockMarkdown({
      type: 'code',
      lang: 'markdown',
      code: '```js\nx\n```'
    });
    assert.equal(markdown, '````markdown\n```js\nx\n```\n````');
  });

  it('keeps inline code in step titles and escapes tildes in prose', () => {
    const flow = {
      ...blocksByType.flow,
      steps: [{ title: 'Call `next()`', text: 'About ~5 ms.' }]
    };
    assert.match(writeBlockMarkdown(flow), /^1\. \*\*Call `next\(\)`\.\*\* About \\~5 ms\.$/m);
  });

  it('writes the boxes and arrows of a diagram by their names, before its steps', () => {
    const flow = {
      ...blocksByType.flow,
      nodes: [
        { id: 'client', label: 'Client', sub: 'web_app' },
        { id: 'server', label: 'Server' }
      ],
      edges: [
        { id: 'send', from: 'client', to: 'server', label: 'new row' },
        { id: 'answer', from: 'server', to: 'client' }
      ]
    };
    assert.ok(
      writeBlockMarkdown(flow).includes(
        [
          'Boxes in the diagram:\n\n- **Client** (web\\_app)\n- **Server**',
          'Arrows in the diagram:\n\n- **Client** -> **Server**: new row\n- **Server** -> **Client**',
          '1. **Send.** The client sends.'
        ].join('\n\n')
      )
    );
  });

  it('writes no arrow list for a diagram without arrows', () => {
    assert.doesNotMatch(writeBlockMarkdown({ ...blocksByType.flow, edges: [] }), /Arrows in the diagram/);
  });

  it('writes the goal, names, facts and diagram a reader sees beside a code sample', () => {
    const { logic } = codeLogicExamples;
    const markdown = writeBlockMarkdown({ ...blocksByType.code, logic });
    assert.match(markdown, /\*\*Goal:\*\* Each API key is locked with its own data key/);
    assert.match(markdown, /- key service: `ToyKMS`/);
    assert.match(markdown, /^3\. .+\n {3}- Now true: Three rows are stored$/m);
    assert.match(markdown, /- \*\*Key service\*\* \(ToyKMS\)/);
    assert.match(markdown, /- \*\*App server\*\* -> \*\*Key service\*\*: new data key\? \(step 3\)/);
  });

  it('writes the arrows of a code diagram in step order, and facts as the plain text a reader sees', () => {
    const { logic } = codeLogicExamples;
    assert.ok(logic.diagram);
    const [firstStep, ...laterSteps] = logic.steps;
    const markdown = writeBlockMarkdown({
      ...blocksByType.code,
      logic: {
        ...logic,
        steps: [{ ...firstStep, holds: [{ claim: 'The row is [[1, 2]]', check: {} }] }, ...laterSteps],
        diagram: { ...logic.diagram, messages: [...logic.diagram.messages].reverse() }
      }
    });
    const stepNumbers = [...markdown.matchAll(/\(step (\d)\)$/gm)].map((match) => Number(match[1]));
    assert.deepEqual(
      stepNumbers,
      logic.diagram.messages.map((message) => message.step)
    );
    assert.match(markdown, /- Now true: The row is \\\[\\\[1, 2\\\]\\\]/);
  });

  it('writes the definition of a word defined in place after the word', () => {
    assert.equal(
      writeBlockMarkdown({ type: 'p', text: 'A [[nonce::a number used once]] is public.' }),
      'A nonce (a number used once) is public.'
    );
  });

  it('writes a comparison as a table and escapes pipes inside cells', () => {
    assert.equal(
      writeBlockMarkdown(blocksByType.compare),
      '*Modes*\n\n| Mode | Use |\n| --- | --- |\n| GCM | a \\| b |'
    );
  });

  it('writes a quiz with its options and answer, and media as links', () => {
    assert.equal(
      writeBlockMarkdown(blocksByType.check),
      '**Quiz.** Who opens it?\n\n1. Store\n2. Server\n\nAnswer: option 2. The server.'
    );
    assert.equal(
      writeBlockMarkdown(blocksByType.video),
      '**Video.** [Generators \\[part 1\\]](https://www.youtube.com/watch?v=Bzfu83LiEZs) from Tutorials.'
    );
    assert.match(writeBlockMarkdown(blocksByType.article), /\[Functional HOWTO\]\(https:\/\/docs\.example\/howto\)/);
  });

  it('writes code with its other languages and output, without the run marker', () => {
    const markdown = writeBlockMarkdown(blocksByType.code);
    assert.match(markdown, /^\*\*Seal\*\*\n\n```python\nprint\(1\)\n```/);
    assert.match(markdown, /```typescript\nconsole\.log\(1\);\n```/);
    assert.match(markdown, /Output:\n\n```text\n1\n```/);
    assert.doesNotMatch(markdown, /run=/);
  });

  it('keeps the explain-back rubric out, since the learner never sees it', () => {
    assert.doesNotMatch(writeBlockMarkdown(blocksByType.explainback), /iterable/);
  });

  it('writes every module of a real course in order under the course title', () => {
    const markdown = writeCourseMarkdown(readCourseSource(crdtsCourse.pack));
    const moduleHeadings = [...markdown.matchAll(/^## Module (\d+): (.+)$/gm)];
    assert.ok(markdown.startsWith('# CRDTs, Deeply\n'));
    assert.deepEqual(
      moduleHeadings.map((heading) => heading[2].replace(/\\(.)/g, '$1')),
      crdtsCourse.pack.modules.map((modulePack) => modulePack.title)
    );
    for (const modulePack of crdtsCourse.pack.modules)
      for (const section of modulePack.sections) assert.ok(markdown.includes(`### ${section.title}`));
  });

  it('names modules that are not ready as skipped and marks unverified ones', () => {
    const [firstModule, secondModule] = readCourseSource(pythonGeneratorsPack).modules;
    const pendingModule: ModuleMarkdownSource = {
      ...secondModule,
      status: 'pending',
      pack: undefined
    };
    const markdown = writeCourseMarkdown({
      ...readCourseSource(pythonGeneratorsPack),
      modules: [pendingModule, { ...firstModule, isUnverified: true }]
    });
    assert.match(markdown, /## Module 2: Writing generators\n\n.+\n\n\*Skipped: it is not written yet\.\*/);
    assert.match(markdown, /## Module 1: [^\n]+\n\n[^\n]+\n\n> \*\*Unverified\.\*\*/);
    assert.ok(markdown.indexOf('## Module 1') < markdown.indexOf('## Module 2'));
  });

  it('writes one module on its own with the same headings the course export uses', () => {
    const [firstModule] = readCourseSource(pythonGeneratorsPack).modules;
    const markdown = writeModuleMarkdown(firstModule);
    assert.ok(markdown.startsWith(`## Module 1: ${firstModule.title}\n\n`));
    assert.ok(writeCourseMarkdown(readCourseSource(pythonGeneratorsPack)).includes(markdown));
  });

  it('writes the quiz list of a module after its sections and before the glossary', () => {
    const { noQuizList, passing } = quizRepeatsExamples;
    const write = (pack: typeof passing) => writeModuleMarkdown({ ...pack, status: 'ready', pack });
    const [lesson, glossary] = write(noQuizList).split('### Glossary');
    const markdown = write(passing);
    assert.ok(markdown.startsWith(`${lesson}### Module quiz\n\n**Quiz.** `));
    assert.ok(markdown.endsWith(`### Glossary${glossary}`));
    assert.equal(markdown.split('Answer: option').length - write(noQuizList).split('Answer: option').length, 2);
  });

  it('writes a bare term mark as its glossary name, also when an earlier module taught it', () => {
    const glossaryTerm = {
      id: 'sealed-box',
      term: 'sealed box',
      definition: 'A box only the owner opens.'
    };
    const teachingModule: ModuleMarkdownSource = {
      n: 1,
      title: 'Boxes',
      summary: '',
      status: 'ready',
      pack: {
        id: 'boxes',
        n: 1,
        title: 'Boxes',
        kicker: '',
        minutes: 5,
        summary: '',
        sections: [
          {
            id: 'one',
            title: 'One',
            blocks: [{ type: 'p', text: 'A [[sealed-box]] hides it.' }]
          }
        ],
        glossary: [glossaryTerm]
      }
    };
    const laterModule: ModuleMarkdownSource = {
      ...teachingModule,
      n: 2,
      pack: { ...teachingModule.pack!, id: 'later', n: 2, glossary: [] }
    };
    const markdown = writeCourseMarkdown({
      title: 'Boxes',
      tagline: '',
      summary: '',
      modules: [teachingModule, laterModule]
    });
    assert.doesNotMatch(markdown, /sealed-box/);
    assert.equal(markdown.match(/A sealed box hides it\./g)?.length, 2);
  });
});
