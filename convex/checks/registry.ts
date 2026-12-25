import { answerKeysCheck } from './answerKeys/check';
import { codeLogicCheck } from './codeLogic/check';
import { codeRunsCheck } from './codeRuns/check';
import { diagramHelpsCheck } from './diagramHelps/check';
import { diagramLayoutCheck } from './diagramLayout/check';
import { factsCitedCheck } from './factsCited/check';
import { jargonCheck } from './jargon/check';
import { linksAndVideosCheck } from './linksAndVideos/check';
import { loadCheck } from './load/check';
import { orderCheck } from './order/check';
import { quizPlacementCheck } from './quizPlacement/check';
import { quizQualityCheck } from './quizQuality/check';
import { quizRepeatsCheck } from './quizRepeats/check';
import { quizTransferCheck } from './quizTransfer/check';
import { readableNamesCheck } from './readableNames/check';
import { shortNamesCheck } from './shortNames/check';
import { teachingQualityCheck } from './teachingQuality/check';
import { termOrderCheck } from './termOrder/check';
import type { CheckID, CheckRegistration } from './types';

export const CHECK_REGISTRY: CheckRegistration[] = [
  { check: codeRunsCheck, mode: 'on' },
  { check: codeLogicCheck, mode: 'on' },
  { check: diagramLayoutCheck, mode: 'shadow' },
  { check: answerKeysCheck, mode: 'on' },
  { check: factsCitedCheck, mode: 'shadow' },
  { check: orderCheck, mode: 'on' },
  { check: termOrderCheck, mode: 'on' },
  { check: jargonCheck, mode: 'shadow' },
  { check: loadCheck, mode: 'on' },
  { check: readableNamesCheck, mode: 'on' },
  { check: shortNamesCheck, mode: 'on' },
  { check: quizQualityCheck, mode: 'shadow' },
  { check: quizPlacementCheck, mode: 'on' },
  { check: quizTransferCheck, mode: 'on' },
  { check: quizRepeatsCheck, mode: 'on' },
  { check: linksAndVideosCheck, mode: 'on' },
  { check: diagramHelpsCheck, mode: 'shadow' },
  { check: teachingQualityCheck, mode: 'on' }
];

export function isBlocking(checkId: CheckID): boolean {
  return CHECK_REGISTRY.some(({ check, mode }) => check.checkId === checkId && mode === 'on');
}
