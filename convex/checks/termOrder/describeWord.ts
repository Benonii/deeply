import { shorten } from '../moduleText';
import { termOrderThresholds } from './thresholds';

export function describeWord(word: string): string {
  return shorten(word, termOrderThresholds.wordCharsInMessage);
}
