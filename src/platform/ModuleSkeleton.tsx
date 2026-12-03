import { SkeletonText } from '../components/SkeletonText';

const PARAGRAPH_LINE_WIDTHS = ['96%', '91%', '94%', '58%'];

export const ModuleSkeleton = () => (
  <article className="module" aria-busy="true" aria-label="Loading module">
    <header className="module-head">
      <div className="module-head-inner">
        <div className="eyebrow">
          <SkeletonText width="16em" />
        </div>
        <h1>
          <SkeletonText width="5em" /> <SkeletonText width="4em" />
        </h1>
        <p className="lede">
          <SkeletonText width="24em" /> <SkeletonText width="10em" />
        </p>
      </div>
    </header>
    <div className="module-body">
      <h2>
        <SkeletonText width="6em" />
      </h2>
      <p>
        {PARAGRAPH_LINE_WIDTHS.map((width) => (
          <span key={width}>
            <SkeletonText width={width} />
            <br />
          </span>
        ))}
      </p>
    </div>
  </article>
);
