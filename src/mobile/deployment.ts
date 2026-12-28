import { PRODUCTION_CONVEX_URL } from '../lib/deployment';

export const APP_CONVEX_URL = process.env.DEEPLY_APP_CONVEX_URL ?? PRODUCTION_CONVEX_URL;
