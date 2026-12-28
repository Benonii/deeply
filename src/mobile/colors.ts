import { createContext, useContext } from 'react';

import { DEEPLY_BRAND } from '../engine/theme';
import { readColors } from './palette';

export const ColorsContext = createContext(readColors(DEEPLY_BRAND, 'light'));

export function useColors() {
  return useContext(ColorsContext);
}
