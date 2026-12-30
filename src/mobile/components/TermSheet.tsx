import { useNavigate } from '@farm.js/native';

import { useLesson } from '../../engine/lesson';
import { useColors } from '../colors';
import { AppButton } from './AppButton';
import { AppSheet } from './AppSheet';
import { AppText } from './AppText';

import type { LessonTerm } from '../../types';

interface TermSheetProps {
  name: string;
  definition: string;
  term: LessonTerm | null;
  onClose: () => void;
}

function readTermPlace(term: LessonTerm | null, lesson: { moduleId: string; basePath: string }) {
  if (term === null) return null;
  if (term.parentLink) return { href: term.parentLink.href, moduleTitle: term.parentLink.moduleTitle };
  if (term.moduleId === lesson.moduleId) return null;
  return { href: `${lesson.basePath}/m/${term.moduleId}`, moduleTitle: term.moduleTitle };
}

export const TermSheet = ({ name, definition, term, onClose }: TermSheetProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const place = readTermPlace(term, useLesson());
  const placeHref = place?.href ?? null;
  return (
    <AppSheet title={name} onClose={onClose}>
      <AppText color={colors.inkSoft}>{definition}</AppText>
      {place && placeHref === null && (
        <AppText size="small" color={colors.muted}>
          Taught in {place.moduleTitle}
        </AppText>
      )}
      {place && placeHref !== null && (
        <AppButton
          label={`Taught in ${place.moduleTitle}`}
          onPress={() => {
            onClose();
            navigate(placeHref);
          }}
        />
      )}
    </AppSheet>
  );
};
