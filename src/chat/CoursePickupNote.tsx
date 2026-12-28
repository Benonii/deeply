import { readPickupText } from './coursePickup';

import type { CoursePickup } from '../../convex/lib/types';

interface CoursePickupNoteProps {
  pickup: CoursePickup;
}

export const CoursePickupNote = ({ pickup }: CoursePickupNoteProps) => (
  <p className="ccard-pickup">{readPickupText(pickup)}</p>
);
