import { listDiagramProblems } from '../../chat/diagram';
import { listPlacedBlocks } from '../moduleText';
import { checkFlowLayout } from './flowFit';
import { checkSequenceLayout } from './sequenceFit';
import { checkFlowStructure, checkSequenceStructure } from './structure';
import { diagramLayoutThresholds } from './thresholds';

import type { Block, ModulePack } from '../../lib/courseSchema';
import type { FlowBlock } from '../../lib/types';
import type { CheckInput, CheckModule, CheckOutcome, CheckProblem } from '../types';

const checkFlowBlock = (block: FlowBlock): string[] => {
  const structure = checkFlowStructure(block);
  if (listDiagramProblems(block).length > 0) return structure;
  return [...structure, ...checkFlowLayout(block)];
};

const listBlockProblems = (block: Block): string[] => {
  if (block.type === 'flow') return checkFlowBlock(block).map((message) => `flow "${block.title}": ${message}`);
  const diagram = block.type === 'code' ? block.logic?.diagram : undefined;
  if (block.type !== 'code' || block.logic === undefined || diagram === undefined) return [];
  const structure = checkSequenceStructure(block.logic, diagram);
  const layout = checkSequenceLayout(diagram, diagramLayoutThresholds.narrowContainerWidth);
  return [...structure, ...layout].map((message) => `code diagram: ${message}`);
};

export function checkDiagramLayout(pack: ModulePack): CheckOutcome {
  const problems: CheckProblem[] = listPlacedBlocks(pack).flatMap(({ block, where }) =>
    listBlockProblems(block).map((message) => ({ where, message }))
  );
  return { pass: problems.length === 0, problems, fixNote: problems.map((problem) => problem.message).join('; ') };
}

export const diagramLayoutCheck: CheckModule = {
  checkId: 'diagram-layout',
  version: '1.0.0',
  stage: 'code',
  run: ({ pack }: CheckInput) => checkDiagramLayout(pack)
};
