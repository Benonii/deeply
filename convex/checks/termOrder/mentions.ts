import { findMentions } from '../termText';
import type { TermMention } from '../types';

export function findMentionOfForms(plainText: string, forms: string[]): TermMention | undefined {
  return forms.flatMap((form) => findMentions(plainText, form)).sort((left, right) => left.start - right.start)[0];
}
