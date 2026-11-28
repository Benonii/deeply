import { defineApp } from 'convex/server';
import polar from '@convex-dev/polar/convex.config';
import rateLimiter from '@convex-dev/rate-limiter/convex.config';
import betterAuth from './betterAuth/convex.config';

const app = defineApp();
app.use(betterAuth);
app.use(polar);
app.use(rateLimiter);
export default app;
