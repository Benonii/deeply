import type { JudgedDiagram } from '../types';

export const NOT_SHOWN_ANSWER = 'not shown';

export const diagramJudgePrompt = `You see a diagram from a lesson, written out as text: its parts, its arrows and the text of each step. You never see the code behind it. The reader sees one step at a time, with that step's arrows lit.

1. Answer each question from the diagram and its step text only. Read every step's text first: many answers sit there. Use 1 to 5 words and the names the diagram uses. If the diagram does not tell you, answer "${NOT_SHOWN_ANSWER}". Do not guess from what such systems usually do.
2. Score the diagram 1 to 5 on each point below. 5 means a careful teacher would change nothing. 3 means it works but is weak. 1 means it fails.
- oneIdeaPerStep: each step shows one idea.
- plainLabels: box and arrow labels are plain words a newcomer reads at a glance.
- stepTextNamesHighlight: each step's text talks about the parts and arrows that step lights up.
- nothingUnused: every part and arrow is used by some step.

Write a note naming the problem whenever a score is below 3.

Reply with JSON only, one answer per question, in order:
{"answers": ["Key service", "not shown"], "scores": {"oneIdeaPerStep": 4, "plainLabels": 5, "stepTextNamesHighlight": 4, "nothingUnused": 5}, "note": ""}`;

export function buildDiagramJudgePrompt(diagram: JudgedDiagram): string {
  const questions = diagram.readerQuestions.map((question, index) => `${index + 1}. ${question.question}`);
  return [
    diagramJudgePrompt,
    '',
    '## The diagram',
    diagram.text,
    '',
    '## Questions',
    ...(questions.length === 0 ? ['None. Reply with an empty answers list.'] : questions)
  ].join('\n');
}
