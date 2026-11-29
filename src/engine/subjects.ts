import type { Block } from '../../convex/lib/courseSchema';

const MAXIMUM_SUBJECT_LENGTH = 200;

export function readSubjectID(block: Block, blockPath: string) {
  if (block.type === 'article') return `article:${block.url}`.slice(0, MAXIMUM_SUBJECT_LENGTH);
  if (block.type === 'video') return `video:${block.youtubeId}:${block.startSec}`;
  return `${block.type}:${blockPath}`.slice(0, MAXIMUM_SUBJECT_LENGTH);
}
