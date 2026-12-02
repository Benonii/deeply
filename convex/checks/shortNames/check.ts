import { findTitleProblem, MODULE_TITLE_MAX_LENGTH, SHORT_TITLE_RULE } from '../../lib/titles';
import type { CheckInput, CheckModule, CheckOutcome } from '../types';

function checkShortNames({ pack }: CheckInput): CheckOutcome {
  const problem = findTitleProblem(pack.title, MODULE_TITLE_MAX_LENGTH);
  if (problem === null) return { pass: true, problems: [], fixNote: '' };
  return {
    pass: false,
    problems: [{ where: `${pack.id}/title`, message: `the module title ${problem}` }],
    fixNote: `rename the module: ${problem}`
  };
}

export const shortNamesCheck: CheckModule = {
  checkId: 'short-names',
  version: '1.0.0',
  stage: 'code',
  prompt: SHORT_TITLE_RULE,
  run: checkShortNames
};
