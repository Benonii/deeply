import type { PaneIconName } from '../types';

const PANE_ICON_PATHS: Record<PaneIconName, string> = {
  previous: 'M10 3 5 8l5 5',
  next: 'm6 3 5 5-5 5',
  share: 'M8 10V2M5 5l3-3 3 3M3 9v4h10V9',
  expand: 'M9 2h5v5M14 2 8.5 7.5M7 14H2V9M2 14l5.5-5.5',
  close: 'm3.5 3.5 9 9m0-9-9 9',
  menu: 'm4 6 4 4 4-4'
};

interface PaneIconProps {
  name: PaneIconName;
}

export const PaneIcon = ({ name }: PaneIconProps) => (
  <svg className="cpane-icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden>
    <path
      d={PANE_ICON_PATHS[name]}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
