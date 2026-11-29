import { useEffect, useMemo, useRef } from 'react';

import { useReadingPosition } from '../chat/paneReading';
import { readThemedStyle, useBrandFonts } from '../engine/theme';
import { CourseHome, ModulePage, PageView } from '../platform/CoursePages';

import type { ShellCourse } from '../platform/model';
import type { CourseSection } from '../types';

interface ExpandedReaderProps {
  course: ShellCourse;
  section: CourseSection | undefined;
  chatId: string | null;
}

function readSectionKey(section: CourseSection | undefined): string {
  return section ? `${section.kind}:${section.id}` : 'home';
}

export const ExpandedReader = ({ course, section, chatId }: ExpandedReaderProps) => {
  const scrollReference = useRef<HTMLElement>(null);
  const style = useMemo(() => readThemedStyle(course.brand), [course.brand]);
  useBrandFonts(course.brand);
  const sectionKey = readSectionKey(section);
  const scrolledKeyReference = useRef(sectionKey);
  useEffect(() => {
    if (scrolledKeyReference.current === sectionKey) return;
    scrolledKeyReference.current = sectionKey;
    scrollReference.current?.scrollTo({ top: 0 });
  }, [sectionKey]);
  useReadingPosition(scrollReference, chatId, course, section?.kind === 'm' ? section.id : null);
  return (
    <main ref={scrollReference} className="themed xwin-read" style={style}>
      {!section && <CourseHome course={course} />}
      {section?.kind === 'm' && <ModulePage course={course} moduleId={section.id} />}
      {section?.kind === 'p' && <PageView course={course} pageId={section.id} />}
    </main>
  );
};
