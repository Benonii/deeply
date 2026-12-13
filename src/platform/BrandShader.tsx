import { lazy, Suspense } from 'react';

import { useSettledSurface } from './settledSurface';

import type { ComponentProps } from 'react';
import type { BrandShaderCanvas } from './BrandShaderCanvas';

const LoadedBrandShader = lazy(() =>
  import('./BrandShaderCanvas').then((loaded) => ({ default: loaded.BrandShaderCanvas }))
);

export function BrandShader(props: ComponentProps<typeof BrandShaderCanvas>) {
  const surfaceReference = useSettledSurface();
  return (
    <div className="brand-shader-surface" ref={surfaceReference}>
      <Suspense fallback={null}>
        <LoadedBrandShader {...props} />
      </Suspense>
    </div>
  );
}
