import type { PaneIconName } from '../types';

const PANE_ICON_PATHS: Record<PaneIconName, string> = {
  previous: 'M10 3 5 8l5 5',
  next: 'm6 3 5 5-5 5',
  expand: 'M9 2h5v5M14 2 8.5 7.5M7 14H2V9M2 14l5.5-5.5',
  close: 'm3.5 3.5 9 9m0-9-9 9',
  menu: 'm4 6 4 4 4-4',
  image:
    'M4 2.75h8A2.25 2.25 0 0 1 14.25 5v6A2.25 2.25 0 0 1 12 13.25H4A2.25 2.25 0 0 1 1.75 11V5A2.25 2.25 0 0 1 4 2.75ZM1.75 10.5l3.25-3.25 2.75 2.75 2-2 4.5 4.5M11.5 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z'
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
