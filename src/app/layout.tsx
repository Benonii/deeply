import { COLOR_SCHEME_SCRIPT } from '@/engine/colorSchemeScript';
import { RootLayout } from '@/pages/RootLayout';
import { siteMetadata, siteViewport } from '@/platform/siteMetadata';

import type { LayoutProps } from '@farm.js/core';

export const metadata = siteMetadata;
export const viewport = siteViewport;

export default function Layout(props: LayoutProps) {
  return (
    <>
      {/* biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed string that applies the saved color scheme before first paint */}
      <script dangerouslySetInnerHTML={{ __html: COLOR_SCHEME_SCRIPT }} />
      <RootLayout {...props} />
    </>
  );
}
