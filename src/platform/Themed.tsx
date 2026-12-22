import { useEffect, useMemo } from 'react';
import type React from 'react';
import type { Brand } from '../../convex/lib/courseSchema';
import { useColorScheme } from '../engine/colorScheme';
import { isLight, readSchemeBrand, readThemedStyle, useBrandFonts } from '../engine/theme';

export function Themed({ brand, children }: { brand: Brand; children: React.ReactNode }) {
  useBrandFonts(brand);
  const style = useMemo(() => readThemedStyle(brand), [brand]);
  const scheme = useColorScheme();
  useEffect(() => {
    const background = readSchemeBrand(brand, scheme).colors.bg;
    document.body.style.background = background;
    document.documentElement.style.colorScheme = isLight(background) ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }, [brand, scheme]);
  return (
    <div className="themed" style={style}>
      {children}
    </div>
  );
}
