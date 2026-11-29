import { CoursePaneHeader } from './CoursePaneHeader';
import { CoursePaneReader } from './CoursePaneReader';
import { CoursePaneSheetHeader } from './CoursePaneSheetHeader';
import { formatPaneModuleParameter, resolvePaneModuleIndex } from './paneParams';

import type { ShellCourse } from '../platform/model';
import type { PaneSectionTarget } from '../types';

interface CoursePaneContentProps {
  chatId: string;
  course: ShellCourse | null | undefined;
  moduleParameter: string;
  isSheet: boolean;
  quizModuleId: string | null;
  sectionTarget: PaneSectionTarget | null;
  onSectionShown: () => void;
  onSelectModule: (moduleParameter: string) => void;
  onOpenQuiz: (moduleId: string | null) => void;
  onClose: () => void;
}

export const CoursePaneContent = ({
  chatId,
  course,
  moduleParameter,
  isSheet,
  quizModuleId,
  sectionTarget,
  onSectionShown,
  onSelectModule,
  onOpenQuiz,
  onClose
}: CoursePaneContentProps) => {
  if (course === undefined) {
    return (
      <div className="cpane-message" aria-busy>
        <span className="skel skel-heading" />
        <span className="skel skel-lede" />
      </div>
    );
  }
  const index = course ? resolvePaneModuleIndex(course.modules, moduleParameter) : null;
  const courseModule = index === null ? undefined : course?.modules[index];
  if (!course || index === null || !courseModule) {
    return (
      <div className="cpane-message">
        <p>This course can't be shown here.</p>
        <button className="btn ghost" type="button" onClick={onClose}>
          Back to the chat
        </button>
      </div>
    );
  }
  const selectIndex = (nextIndex: number) => onSelectModule(formatPaneModuleParameter(nextIndex));
  const openModule = (moduleId: string) => selectIndex(resolvePaneModuleIndex(course.modules, moduleId) ?? 0);
  const Header = isSheet ? CoursePaneSheetHeader : CoursePaneHeader;
  return (
    <>
      <Header course={course} index={index} onSelect={selectIndex} onClose={onClose} />
      <CoursePaneReader
        chatId={chatId}
        course={course}
        moduleId={courseModule.id}
        isSheet={isSheet}
        quizModuleId={quizModuleId}
        sectionTarget={sectionTarget}
        onSectionShown={onSectionShown}
        onOpenModule={openModule}
        onOpenQuiz={onOpenQuiz}
        onClose={onClose}
      />
    </>
  );
};
