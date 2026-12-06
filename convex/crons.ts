import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();
crons.hourly('prune expired desktop sign-ins', { minuteUTC: 17 }, internal.desktopSignIn.pruneExpired, {});
crons.daily('delete abandoned chat images', { hourUTC: 9, minuteUTC: 27 }, internal.chatImages.deleteAbandoned, {});
crons.interval('report card usage to Polar', { minutes: 15 }, internal.polarUsage.reportUsage, {});
export default crons;
