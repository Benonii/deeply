import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsMap } from '../../lib/fixtures/pythonGeneratorsMap';
import { ENVELOPE_PYTHON_SAMPLE } from '../../lib/fixtures/envelopeSamples';
import { buildEnvelopePack, codeLogicExamples } from '../codeLogic/examples';
import { checkDiagramHelps } from './check';
import { diagramHelpsExamples } from './examples';
import { gradeAnswers, isAnswerCorrect, isGradePassing } from './grade';
import { judgeDiagram } from './judge';
import { listJudgedDiagrams } from './render';

import type { DiagramJudgment } from '../types';

const envelopePack = buildEnvelopePack(codeLogicExamples.logic);

const [envelopeDiagram] = listJudgedDiagrams(envelopePack);

const keyAnswers = envelopeDiagram.readerQuestions.map((question) => question.answer);

const judge = (judgments: DiagramJudgment[] | undefined, pack = envelopePack) =>
  checkDiagramHelps({ pack, map: pythonGeneratorsMap, diagramJudgments: judgments });

const judgmentOf = (answers: string[], scores = diagramHelpsExamples.goodScores): DiagramJudgment => ({
  where: envelopeDiagram.where,
  answers,
  scores
});

describe('the diagram text a judge reads', () => {
  it('shows a code diagram as parties, then each step with its arrows in order, and never the code', () => {
    const { text } = envelopeDiagram;
    assert.match(text, /^Diagram: Envelope encryption with a per-row data key/);
    assert.match(text, /Parts, left to right: Key service \(ToyKMS\), App server \(main code\), Database \(rows\)/);
    assert.match(
      text,
      /Step 3\. Store each user's API key\n.+\nArrows, in order:\n- App server -> Key service: new data key\?\n- Key service -> App server: plain \+ locked copy\n- App server -> Database: save both locked keys/
    );
    assert.match(
      text,
      /Step 1\. Lock and unlock helpers\nTwo small helpers lock and unlock bytes with a key\.\nArrows: none/
    );
    for (const codeLine of ENVELOPE_PYTHON_SAMPLE.split('\n').filter((line) => line.trim().length > 12))
      assert.equal(text.includes(codeLine.trim()), false, codeLine);
  });

  it('shows a flow block with what each step lights, boxes and arrows no step uses, and term marks as plain words', () => {
    const [flow] = listJudgedDiagrams(diagramHelpsExamples.flowPack);
    assert.equal(flow.kind, 'flow');
    assert.match(
      flow.text,
      /Boxes: Browser, Server \(PhotoPrint\), Google, Token cache\nBoxes no step lights: Token cache/
    );
    assert.match(flow.text, /Arrows in no step:\n- Server -> Google: refresh/);
    assert.match(
      flow.text,
      /Step 2\. Approve\nYou approve on Google's own login page\.\nHighlighted boxes: Browser, Google/
    );
    assert.match(flow.text, /Highlighted arrows:\n- Browser -> Google: login/);
    assert.equal(flow.text.includes('[['), false);
  });
});

describe('grading a reader answer against the key', () => {
  it('accepts the key in other filler words, plurals and number words', () => {
    assert.equal(isAnswerCorrect('Key service', 'the key service'), true);
    assert.equal(isAnswerCorrect('locked keys', 'both locked key'), true);
    assert.equal(isAnswerCorrect('3', 'three'), true);
    assert.equal(isAnswerCorrect("u2's data key", 'u2 data key'), true);
  });

  it('rejects another part, a partial name and not shown', () => {
    assert.equal(isAnswerCorrect('Key service', 'App server'), false);
    assert.equal(isAnswerCorrect('wrapped data key', 'data key'), false);
    assert.equal(isAnswerCorrect('Key service', 'not shown'), false);
  });

  it('passes at 80 percent: 4 of 5 passes, 3 of 4 does not', () => {
    const questions = [...envelopeDiagram.readerQuestions, { question: 'Who stores rows?', answer: 'Database' }];
    assert.equal(isGradePassing(gradeAnswers(questions, [...keyAnswers, 'not shown'])), true);
    const fourQuestions = envelopeDiagram.readerQuestions;
    const grade = gradeAnswers(fourQuestions, [...keyAnswers.slice(0, 3), '4']);
    assert.equal(grade.correct, 3);
    assert.equal(isGradePassing(grade), false);
    assert.deepEqual(grade.missed, [
      { question: 'How many locked keys does the root key swap touch?', expected: '3', answered: '4' }
    ]);
  });
});

describe('the diagram-helps check', () => {
  it('passes a diagram whose questions a blind reader answers and whose scores are 3 or more', () => {
    const outcome = judge([judgmentOf(keyAnswers)]);
    assert.equal(outcome.pass, true);
    assert.deepEqual(outcome.problems, []);
  });

  it('fails a diagram the reader cannot answer from, naming each miss', () => {
    const outcome = judge([judgmentOf(['App server', ...keyAnswers.slice(1)])]);
    assert.equal(outcome.pass, false);
    assert.match(
      outcome.problems[0].message,
      /answered 3 of 4: "Which part keeps the root key\?" expected "Key service", got "App server"/
    );
  });

  it('flags a rubric score below 3 with the fix and the judge note', () => {
    const outcome = judge([
      {
        ...judgmentOf(keyAnswers, { ...diagramHelpsExamples.goodScores, plainLabels: 2 }),
        note: 'labels are code names'
      }
    ]);
    assert.equal(outcome.pass, false);
    assert.match(outcome.problems[0].message, /plain labels scores 2 of 5/);
    assert.match(outcome.problems[1].message, /judge's note: labels are code names/);
  });

  it('asks for reader questions on a code diagram that has none', () => {
    const { readerQuestions, ...diagram } = codeLogicExamples.logic.diagram ?? { parties: [], messages: [] };
    const pack = buildEnvelopePack({ ...codeLogicExamples.logic, diagram });
    assert.equal(readerQuestions?.length, 4);
    const outcome = checkDiagramHelps({
      pack,
      map: pythonGeneratorsMap,
      diagramJudgments: [judgmentOf([])]
    });
    assert.match(outcome.problems[0].message, /the code diagram has no reader questions/);
  });

  it('says so, without failing, when the diagrams were never judged', () => {
    const outcome = judge(undefined);
    assert.equal(outcome.pass, true);
    assert.match(outcome.problems[0].message, /the diagrams were not judged/);
  });

  it('reports a judge that did not answer', () => {
    const outcome = judge([{ where: envelopeDiagram.where, answers: [], error: 'OPENAI_API_KEY is not set' }]);
    assert.equal(outcome.pass, false);
    assert.match(outcome.problems[0].message, /the judge did not answer: OPENAI_API_KEY is not set/);
  });
});

describe('asking the judge', () => {
  it('sends the questions without their answers and reads a fenced JSON reply', async () => {
    const prompts: string[] = [];
    const reply = JSON.stringify({ answers: keyAnswers, scores: diagramHelpsExamples.goodScores });
    const judgment = await judgeDiagram(envelopeDiagram, async (prompt) => {
      prompts.push(prompt);
      return { text: `\`\`\`json\n${reply}\n\`\`\``, inputTokens: 900, outputTokens: 120 };
    });
    const questionLines = envelopeDiagram.readerQuestions.map(
      (question, index) => `${index + 1}. ${question.question}`
    );
    assert.equal(prompts[0].split('## Questions\n')[1], questionLines.join('\n'));
    assert.deepEqual(judgment.answers, keyAnswers);
    assert.equal(judgment.inputTokens, 900);
  });

  it('turns an unreadable reply or a failed call into an error on the judgment', async () => {
    const unreadable = await judgeDiagram(envelopeDiagram, async () => ({
      text: '{"answers": "Key service"}',
      inputTokens: 1,
      outputTokens: 1
    }));
    assert.match(unreadable.error ?? '', /the reply did not match/);
    const failed = await judgeDiagram(envelopeDiagram, async () => {
      throw new Error('rate limited');
    });
    assert.equal(failed.error, 'rate limited');
  });
});
