import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';
import { useState } from 'react';

import { COURSE_PALETTE_NAMES, COURSE_PALETTES, DEEPLY_BRAND } from '../../convex/lib/brand';
import { giveCoursePalette, readCoursePaletteIndex } from '../../convex/lib/brand';
import { readGeneratedCourseSlug } from '../../convex/player/courseSource';
import { readSchemeBrand } from '../engine/theme';
import { useColorScheme } from '../engine/colorScheme';

import type { CSSProperties } from 'react';
import type { ShellCourse } from '../platform/model';

interface CourseColorPickerProps {
  course: ShellCourse;
}

export const CourseColorPicker = ({ course }: CourseColorPickerProps) => {
  const setPalette = useMutation(anyApi.courses.setPalette);
  const scheme = useColorScheme();
  const [saveError, setSaveError] = useState<string | null>(null);
  const courseSlug = readGeneratedCourseSlug(course.id);
  const chosenIndex = readCoursePaletteIndex(course.brand);
  const choosePalette = async (paletteIndex: number) => {
    setSaveError(null);
    try {
      await setPalette({ slug: courseSlug, paletteIndex });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    }
  };
  if (!courseSlug) return null;
  return (
    <div className="course-color">
      <span className="course-color-label" aria-hidden>
        Course color
      </span>
      <div className="course-color-swatches">
        {COURSE_PALETTES.map((palette, paletteIndex) => (
          <button
            key={palette.accent}
            className="course-color-swatch"
            type="button"
            role="menuitemradio"
            aria-checked={paletteIndex === chosenIndex}
            aria-label={`${COURSE_PALETTE_NAMES[paletteIndex]} course color`}
            title={COURSE_PALETTE_NAMES[paletteIndex]}
            style={
              {
                '--swatch-color': readSchemeBrand(giveCoursePalette(DEEPLY_BRAND, palette), scheme).colors.accent
              } as CSSProperties
            }
            onClick={() => choosePalette(paletteIndex)}
          />
        ))}
      </div>
      {saveError && (
        <span className="course-color-error" role="alert">
          {saveError}
        </span>
      )}
    </div>
  );
};
