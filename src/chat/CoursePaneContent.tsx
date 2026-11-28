import { CoursePaneHeader } from './CoursePaneHeader';
import { CoursePaneReader } from './CoursePaneReader';
import { CoursePaneSheetHeader } from './CoursePaneSheetHeader';
import { formatPaneModuleParam, resolvePaneModuleIndex } from './paneParams';

import type { ShellCourse } from '../platform/model';

interface CoursePaneContentProps {
  course: ShellCourse | null | undefined;
  moduleParam: string;
  isSheet: boolean;
  onSelectModule: (moduleParam: string) => void;
  onClose: () => void;
}

export const CoursePaneContent = ({
  course,
  moduleParam,
  isSheet,
  onSelectModule,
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
  const index = course ? resolvePaneModuleIndex(course.modules, moduleParam) : null;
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
  const selectIndex = (nextIndex: number) => onSelectModule(formatPaneModuleParam(nextIndex));
  const openModule = (moduleId: string) => selectIndex(resolvePaneModuleIndex(course.modules, moduleId) ?? 0);
  const Header = isSheet ? CoursePaneSheetHeader : CoursePaneHeader;
  return (
    <>
      <Header course={course} index={index} onSelect={selectIndex} onClose={onClose} />
      <CoursePaneReader course={course} moduleId={courseModule.id} onOpenModule={openModule} />
    </>
  );
};
