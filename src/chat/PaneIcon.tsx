import type { PaneIconName } from '../types';

const PANE_ICON_PATHS: Record<PaneIconName, string> = {
  previous: 'M10 3 5 8l5 5',
  next: 'm6 3 5 5-5 5',
  expand: 'M9 2h5v5M14 2 8.5 7.5M7 14H2V9M2 14l5.5-5.5',
  close: 'm3.5 3.5 9 9m0-9-9 9',
  menu: 'm4 6 4 4 4-4',
  delete: 'M2.75 4.5h10.5M6.25 4.5V3h3.5v1.5M4.25 4.5l.6 8.1a1 1 0 0 0 1 .9h4.3a1 1 0 0 0 1-.9l.6-8.1',
  quote: 'M3 9.5V7.25A3.25 3.25 0 0 1 6.25 4M3 9.5h3v3H3zM9 9.5V7.25A3.25 3.25 0 0 1 12.25 4M9 9.5h3v3H9z',
  reply: 'M6.5 4 2.5 8l4 4M2.5 8H10a3.5 3.5 0 0 1 3.5 3.5V13',
  simplify: 'M2.75 4.5h10.5M4.75 8h6.5M6.75 11.5h2.5',
  down: 'M8 2.75v10.5M3.75 9 8 13.25 12.25 9',
  image:
    'M4 2.75h8A2.25 2.25 0 0 1 14.25 5v6A2.25 2.25 0 0 1 12 13.25H4A2.25 2.25 0 0 1 1.75 11V5A2.25 2.25 0 0 1 4 2.75ZM1.75 10.5l3.25-3.25 2.75 2.75 2-2 4.5 4.5M11.5 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
  microphone:
    'M8 1.75A2.25 2.25 0 0 1 10.25 4v3.5a2.25 2.25 0 0 1-4.5 0V4A2.25 2.25 0 0 1 8 1.75ZM3.75 7.5a4.25 4.25 0 0 0 8.5 0M8 11.75v2.5',
  deeper: 'M3.5 2.75v5.5A2.75 2.75 0 0 0 6.25 11h7M10.25 8l3 3-3 3',
  stop: 'M5.5 4.75h5a.75.75 0 0 1 .75.75v5a.75.75 0 0 1-.75.75h-5a.75.75 0 0 1-.75-.75v-5a.75.75 0 0 1 .75-.75Z',
  plus: 'M8 3v10M3 8h10',
  camera:
    'M4.25 4.25h1.5l1-1.5h2.5l1 1.5h1.5a1.5 1.5 0 0 1 1.5 1.5v5.5a1.5 1.5 0 0 1-1.5 1.5h-7.5a1.5 1.5 0 0 1-1.5-1.5v-5.5a1.5 1.5 0 0 1 1.5-1.5ZM10.25 8.25a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z',
  send: 'M8 13V3.5M3.75 7.75 8 3.5l4.25 4.25'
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
