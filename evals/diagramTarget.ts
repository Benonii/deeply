import { diagramHelpsCheck } from '../convex/checks/diagramHelps/check';
import { judgeModuleDiagrams } from '../convex/checks/diagramHelps/judge';
import { listJudgedDiagrams } from '../convex/checks/diagramHelps/render';
import { buildCaseMap, buildCasePack, buildCaseSection } from './casePack';
import { createModelJudge } from './judges';
import { DiagramHelpsCase } from './validators';

import type { AskModel, CheckInput } from '../convex/checks/types';
import type { EvalTarget, Judge, JudgedCase, JudgeReply } from './types';

const sumOptional = (replies: JudgeReply[], read: (reply: JudgeReply) => number | undefined) =>
  replies.some((reply) => read(reply) !== undefined)
    ? replies.reduce((total, reply) => total + (read(reply) ?? 0), 0)
    : undefined;

function combineReplies(replies: JudgeReply[]): JudgeReply {
  return {
    text: replies.map((reply) => reply.text).join('\n'),
    costUSD: sumOptional(replies, (reply) => reply.costUSD),
    inputTokens: sumOptional(replies, (reply) => reply.inputTokens),
    outputTokens: sumOptional(replies, (reply) => reply.outputTokens)
  };
}

async function judgeDiagramCase(input: CheckInput, judge: Judge, caseID: string): Promise<JudgedCase> {
  const replies: JudgeReply[] = [];
  const askModel: AskModel = async (prompt) => {
    const reply = await judge.ask(prompt, caseID);
    replies.push(reply);
    return { text: reply.text, inputTokens: reply.inputTokens ?? 0, outputTokens: reply.outputTokens ?? 0 };
  };
  const diagramJudgments = await judgeModuleDiagrams(input.pack, askModel);
  const reply = combineReplies(replies);
  const failed = diagramJudgments.find((judgment) => judgment.error !== undefined);
  if (failed?.error !== undefined) return { ok: false, error: `the judge failed: ${failed.error}`, reply };
  return { ok: true, input: { ...input, diagramJudgments }, reply };
}

export const diagramHelpsTarget: EvalTarget = {
  check: diagramHelpsCheck,
  prepareCases: (raw) =>
    DiagramHelpsCase.array()
      .parse(raw)
      .map((calibrationCase) => ({
        calibrationCase,
        input: {
          pack: buildCasePack({ topic: calibrationCase.topic, sections: [buildCaseSection([calibrationCase.block])] }),
          map: buildCaseMap({ topic: calibrationCase.topic })
        }
      })),
  describeMaterial: (input) => listJudgedDiagrams(input.pack).map((diagram) => diagram.text),
  judgeCase: judgeDiagramCase,
  createJudge: createModelJudge,
  knownLimit: 'answers are graded by word match against the key, so a right answer in other words counts as wrong'
};
