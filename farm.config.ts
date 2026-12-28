import { betterAuth } from '@farm.js/better-auth';
import { convex } from '@farm.js/convex';
import { convexBetterAuth } from '@farm.js/convex/better-auth';
import { defineConfig } from '@farm.js/core';
import { withDesktopSession } from './src/desktop/desktopAuth';
import { deriveConvexSiteURL, isDesktopTarget, PRODUCTION_WEB_URL, readConvexURL } from './src/lib/deployment';
import { withNavigationRedirects } from './src/lib/authNavigation';
import { oauthDiscovery } from './src/lib/oauthDiscovery';

const readOptionalValue = (value: string | undefined) => value ?? '';

const convexURL = readConvexURL();
const convexSiteURL = deriveConvexSiteURL(convexURL);
const auth = withNavigationRedirects(withDesktopSession(convexBetterAuth({ siteURL: convexSiteURL }), convexSiteURL));

export default defineConfig({
  desktop: {
    name: 'Deeply',
    id: 'app.learndeeply.desktop',
    icon: 'brand/deeply-icon-1024.png',
    window: { width: 1280, height: 820 }
  },
  mobile: {
    id: 'app.learndeeply',
    name: 'Deeply',
    server: process.env.DEEPLY_APP_SERVER_URL ?? PRODUCTION_WEB_URL,
    tabs: [
      { path: '/', title: 'Home', icon: 'home' },
      { path: '/chats', title: 'Chats', icon: 'notes' },
      { path: '/courses', title: 'Courses', icon: 'search' },
      { path: '/account', title: 'Account', icon: 'person' }
    ],
    native: { auto: 'off' }
  },
  env: {
    public: {
      CONVEX_URL: (value: string | undefined) => (isDesktopTarget() ? convexURL : (value ?? convexURL)),
      FARM_GA_MEASUREMENT_ID: readOptionalValue
    }
  },
  integrations: {
    convex: convex({
      url: convexURL,
      dev: !isDesktopTarget(),
      token: auth.token,
      provider: { module: '@/platform/convexClient', export: 'ConvexClientProvider' }
    }),
    auth: betterAuth({ instance: auth }),
    oauthDiscovery: oauthDiscovery()
  }
});
