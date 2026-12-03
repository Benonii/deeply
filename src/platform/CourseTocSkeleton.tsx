import { SkeletonText } from '../components/SkeletonText';

const MODULE_TITLE_WIDTHS = ['8em', '6em', '7em'];

export const CourseTocSkeleton = () => (
  <nav className="xwin-toc" aria-hidden>
    <span className="xwin-toc-item">
      <span className="xwin-toc-n">◇</span>
      <span className="xwin-toc-title">Overview</span>
    </span>
    <h2 className="nav-label">Modules</h2>
    {MODULE_TITLE_WIDTHS.map((width) => (
      <span key={width} className="xwin-toc-item">
        <span className="xwin-toc-n" />
        <span className="xwin-toc-title">
          <SkeletonText width={width} />
        </span>
      </span>
    ))}
  </nav>
);
