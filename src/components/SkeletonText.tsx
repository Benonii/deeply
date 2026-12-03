interface SkeletonTextProps {
  width: string;
}

export const SkeletonText = ({ width }: SkeletonTextProps) => <span className="skel skel-text" style={{ width }} />;
