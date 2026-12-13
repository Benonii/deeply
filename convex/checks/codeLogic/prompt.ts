import { TOP_LEVEL_PARTY } from '../../lib/courseSchema';
import { codeLogicExamples } from './examples';
import { codeLogicThresholds } from './thresholds';

import type { CodeLogic } from '../../lib/courseSchema';
import type { ReaderQuestion } from '../../lib/types';

const EXAMPLE_STEP_COUNT = 4;

const EXAMPLE_MESSAGE_IDS = ['store-row', 'unlock-u2', 'u2-key'];

const EXAMPLE_PARTY_SYMBOLS = ['decrypt'];

export function buildCompactLogicExample(logic: CodeLogic): CodeLogic {
  const { diagram } = logic;
  return {
    goal: logic.goal,
    names: logic.names.slice(0, 2),
    steps: logic.steps.slice(0, EXAMPLE_STEP_COUNT),
    ...(diagram === undefined
      ? {}
      : {
          diagram: {
            parties: diagram.parties.map(({ code, ...party }) => {
              const shownCode = (code ?? []).filter((entry) => EXAMPLE_PARTY_SYMBOLS.includes(entry.symbol));
              return shownCode.length === 0 ? party : { ...party, code: shownCode };
            }),
            messages: diagram.messages.filter((message) => EXAMPLE_MESSAGE_IDS.includes(message.id)),
            ...(diagram.readerQuestions === undefined ? {} : { readerQuestions: diagram.readerQuestions })
          }
        })
  };
}

const formatJsonLines = (logicParts: unknown[], indent: string) =>
  logicParts.map((logicPart) => `${indent}${JSON.stringify(logicPart)}`).join(',\n');

const formatReaderQuestions = (readerQuestions: ReaderQuestion[] | undefined): string[] =>
  readerQuestions === undefined
    ? []
    : ['    "readerQuestions": [', formatJsonLines(readerQuestions, '      '), '    ]'];

export function formatLogicExample(logic: CodeLogic): string {
  const lines = [
    '{',
    `  "goal": ${JSON.stringify(logic.goal)},`,
    `  "names": ${JSON.stringify(logic.names)},`,
    '  "steps": [',
    formatJsonLines(logic.steps, '    '),
    `  ]${logic.diagram === undefined ? '' : ','}`
  ];
  if (logic.diagram !== undefined)
    lines.push(
      '  "diagram": {',
      '    "parties": [',
      formatJsonLines(logic.diagram.parties, '      '),
      '    ],',
      '    "messages": [',
      formatJsonLines(logic.diagram.messages, '      '),
      `    ]${logic.diagram.readerQuestions === undefined ? '' : ','}`,
      ...formatReaderQuestions(logic.diagram.readerQuestions),
      '  }'
    );
  return [...lines, '}'].join('\n');
}

const LINE_LIMIT = codeLogicThresholds.minimumLinesForLogic;

export const CODE_LOGIC_RULE = `Every code block of ${LINE_LIMIT} lines or more, counted in its longest language version, needs a logic field: plain steps that explain the code. Shorter blocks get none.`;

export const codeLogicPrompt = `# Code logic

${CODE_LOGIC_RULE} The reader sees the same steps as a list, beside the code and as a diagram. Code checks them against the running sample.

- goal: one sentence on what the sample proves.
- names: the plain name the steps use for each code name, like "key service" for ToyKMS. Each identifier must appear in the code.
- steps: 3 to 7, in run order. A title of 2 to 7 words and 1 to 3 short sentences in plain words.
- lines: for each step, line ranges per language, keyed by the block lang and each variant lang. Lines count from 1 and a range includes both ends. Together the steps cover every non-blank line exactly once. Each range starts and ends on a whole top-level statement.
- Steps follow run order. Only a step that holds nothing but def, class and import lines, or a step marked skippable, may come before the code that uses it.
- skippable: true marks helpers the idea does not depend on.
- prints: exactly what the step prints, every line. Leave it out when the step prints nothing.
- holds: optional facts shown to the reader. Each has a claim and a check per language: a boolean expression that is true right after the step, like len(rows) == 3.
- Identifiers match across languages after lowercasing and removing underscores, so generate_data_key matches generateDataKey.
- diagram: only when two or more parties exchange data through calls. Leave it out otherwise.
- parties: 2 to 4. Each identifier is a variable, class or top-level function in the code, or ${TOP_LEVEL_PARTY} for the top-level code. A plain data object, like a dict of rows, can be a party. A function that stands for its own place, like an enclave or a server handler, is its own party: never merge two places into one box, or the diagram shows data reaching a place it never reaches.
- code on a party: what the reader can open. symbol is the class, function or method defined in its lines, title is short, summary is one line, lines is one range per language, and notes are optional per language with a line inside the range.
- messages: in run order. from and to are party ids, step counts from 1, and lines is one range per language inside that step where the call happens. calls names the code symbol of the target party it calls. A message with no calls is a return.
- readerQuestions: 3 to 5 on every diagram. Each asks something the code answers, like "Which part never sees the key unlocked?". A judge who sees only the diagram and the step text, never the code, must be able to answer it. Answers are 1 to 5 words and use the names on the diagram.
- Every message must match a real call or return, in order. A message into a data object passes when that object changes during the step. A message out of one passes when its lines read it.

Part of the logic for an envelope encryption sample, cut to its first ${EXAMPLE_STEP_COUNT} steps:

${formatLogicExample(buildCompactLogicExample(codeLogicExamples.logic))}

When the code-logic check fails, its fix notes come back with the step, line or message to fix.`;
