import { ExpandedFrame } from '../expanded/ExpandedFrame';

const PARAGRAPH_LINE_WIDTHS = ['96%', '91%', '94%', '58%', '93%', '88%', '72%'];

export function CourseSkeleton() {
  return (
    <ExpandedFrame title="">
      <article className="module" aria-busy="true" aria-label="Loading course">
        <header className="module-head">
          <div className="module-head-inner">
            <span className="skel skel-eyebrow" />
            <span className="skel skel-heading" />
            <span className="skel skel-lede" />
          </div>
        </header>
        <div className="module-body">
          {PARAGRAPH_LINE_WIDTHS.map((width) => (
            <span key={width} className="skel skel-line" style={{ width }} />
          ))}
        </div>
      </article>
    </ExpandedFrame>
  );
}
