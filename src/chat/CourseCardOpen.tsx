import { Link } from '@farm.js/core/client';

import { usePaneControl } from './paneControl';
import { isCardForChat } from './paneParams';

import type { CourseCardView } from '../../convex/lib/types';

interface CourseCardOpenProps {
  card: CourseCardView;
}

export const CourseCardOpen = ({ card }: CourseCardOpenProps) => {
  const { activeRow, openPane } = usePaneControl();
  const opensPane = card.status.kind === 'ready' && activeRow !== undefined && isCardForChat(card, activeRow);
  if (opensPane) {
    return (
      <button className="btn primary ccard-open" type="button" onClick={() => openPane()}>
        Open course
      </button>
    );
  }
  if (!card.href) return null;
  return (
    <Link className="btn primary ccard-open" href={card.href}>
      Open
    </Link>
  );
};
