import type { Brand } from '../../courseSchema';

export const crdtsBrand: Brand = {
  name: 'CRDTs',
  colors: {
    bg: '#000000',
    surface: '#0b0b0b',
    surface2: '#161616',
    fg: '#f4f4f4',
    fg2: '#cfcfcf',
    muted: '#8c8c8c',
    line: '#272727',
    accent: '#3ee6c1',
    accent2: '#ff5fa2',
    accent3: '#8b7cff',
    onAccent: '#00140f'
  },
  fonts: {
    display: 'Syne',
    body: 'IBM Plex Sans',
    mono: 'IBM Plex Mono'
  },
  shader: {
    kind: 'mesh',
    colors: ['#000000', '#3ee6c1', '#8b7cff', '#ff5fa2', '#000000']
  },
  logoSvg:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#000"/><circle cx="25" cy="32" r="15" fill="none" stroke="#ff5fa2" stroke-width="5"/><circle cx="39" cy="32" r="15" fill="none" stroke="#8b7cff" stroke-width="5"/><path d="M32 19.6a15 15 0 0 1 0 24.8a15 15 0 0 1 0-24.8z" fill="#3ee6c1"/></svg>',
  source: 'designed'
};
