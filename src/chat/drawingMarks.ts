import { stripLessonMarks } from '../../convex/lib/lessonMarks';
import { stripCitationMarkers } from './citationMarkers';

export function stripDrawingMarks(text: string): string {
  return stripLessonMarks(stripCitationMarkers(text));
}
