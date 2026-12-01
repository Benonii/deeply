import { SubCourseConfirm } from './SubCourseConfirm';
import { closeSubCourseConfirm, usePendingSubCourseConfirm } from './subCourseStore';

interface SubCourseDockProps {
  chatId: string | undefined;
}

export const SubCourseDock = ({ chatId }: SubCourseDockProps) => {
  const pending = usePendingSubCourseConfirm(chatId);
  if (!pending) return null;
  return (
    <div className="subcourse-dock">
      <SubCourseConfirm
        key={`${pending.proposal.anchor.moduleId}:${pending.proposal.anchor.quote ?? ''}`}
        parentChatId={pending.chatId}
        proposal={pending.proposal}
        onCancel={closeSubCourseConfirm}
        onStarted={closeSubCourseConfirm}
      />
    </div>
  );
};
