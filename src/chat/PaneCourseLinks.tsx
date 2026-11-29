import { PaneIcon } from './PaneIcon';
import { copyCourseLink, openInNewTab } from './paneDom';

interface PaneCourseLinksProps {
  expandedPath: string;
}

export const PaneCourseLinks = ({ expandedPath }: PaneCourseLinksProps) => (
  <>
    <button
      className="cpane-button"
      type="button"
      aria-label="Copy a link to this module"
      title="Share"
      onClick={() => copyCourseLink(expandedPath)}
    >
      <PaneIcon name="share" />
    </button>
    <button
      className="cpane-button"
      type="button"
      aria-label="Open the course in a new tab"
      title="Expand"
      onClick={() => openInNewTab(expandedPath)}
    >
      <PaneIcon name="expand" />
    </button>
  </>
);
