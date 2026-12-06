import { extractJson } from '../../generate/llm';
import { readErrorMessage } from '../../lib/runnerOutput';
import { DiagramJudgeReply } from '../validators';
import { buildDiagramJudgePrompt } from './prompt';
import { listJudgedDiagrams } from './render';

import type { ModulePack } from '../../lib/courseSchema';
import type { AskModel, DiagramJudgment, JudgedDiagram } from '../types';

export async function judgeDiagram(diagram: JudgedDiagram, askModel: AskModel): Promise<DiagramJudgment> {
  try {
    const reply = await askModel(buildDiagramJudgePrompt(diagram));
    const usage = { inputTokens: reply.inputTokens, outputTokens: reply.outputTokens };
    const parsed = DiagramJudgeReply.safeParse(extractJson(reply.text));
    if (!parsed.success)
      return { where: diagram.where, answers: [], error: `the reply did not match: ${parsed.error.message}`, ...usage };
    return { where: diagram.where, ...parsed.data, ...usage };
  } catch (error) {
    return { where: diagram.where, answers: [], error: readErrorMessage(error) };
  }
}

export function judgeModuleDiagrams(pack: ModulePack, askModel: AskModel): Promise<DiagramJudgment[]> {
  return Promise.all(listJudgedDiagrams(pack).map((diagram) => judgeDiagram(diagram, askModel)));
}
