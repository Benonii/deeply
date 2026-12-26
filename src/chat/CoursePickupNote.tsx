import type { CoursePickup } from '../../convex/lib/types';
import type { PDFReading } from '../../convex/pdf/types';

interface CoursePickupNoteProps {
  pickup: CoursePickup;
}

function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function readWaitingText(serverBuildAt: number | null): string {
  if (serverBuildAt === null) return 'Waiting for your Claude to pick this up.';
  if (serverBuildAt <= Date.now()) return 'Waiting for your Claude. Deeply starts building it itself in a moment.';
  return `Waiting for your Claude. Deeply builds it itself at ${formatTime(serverBuildAt)} if no Claude picks it up.`;
}

function readPDFText({ filename, pagesRead, pageCount }: PDFReading): string {
  if (pagesRead < pageCount) return `Reading ${filename}: ${pagesRead} of ${pageCount} pages done.`;
  return `Deeply has read all ${pageCount} pages of ${filename} and is building the course from them.`;
}

function readPickupText(pickup: CoursePickup): string {
  if (pickup.kind === 'builtFromPDF') return readPDFText(pickup);
  if (pickup.kind === 'builtByDeeply') return 'No Claude picked this up, so Deeply is building it itself.';
  if (pickup.kind === 'writingBrief') return 'Deeply is researching and writing this brief. It takes a few minutes.';
  return readWaitingText(pickup.serverBuildAt);
}

export const CoursePickupNote = ({ pickup }: CoursePickupNoteProps) => (
  <p className="ccard-pickup">{readPickupText(pickup)}</p>
);
