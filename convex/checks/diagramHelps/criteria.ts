import type { DiagramCriterion } from '../types';

export const DIAGRAM_CRITERIA: DiagramCriterion[] = [
  { key: 'oneIdeaPerStep', label: 'one idea per step', fix: 'split steps that show more than one idea' },
  { key: 'plainLabels', label: 'plain labels', fix: 'label boxes and arrows in plain words a newcomer knows' },
  {
    key: 'stepTextNamesHighlight',
    label: 'step text names what is lit',
    fix: 'make each step text talk about the parts and arrows that step lights up'
  },
  { key: 'nothingUnused', label: 'nothing unused', fix: 'remove boxes and arrows no step uses' }
];
