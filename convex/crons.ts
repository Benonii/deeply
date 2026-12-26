import { cronJobs } from 'convex/server';
import { internal } from './_generated/api';

const crons = cronJobs();
crons.hourly('prune expired desktop sign-ins', { minuteUTC: 17 }, internal.desktopSignIn.pruneExpired, {});
crons.daily('delete abandoned chat images', { hourUTC: 9, minuteUTC: 27 }, internal.chatImages.deleteAbandoned, {});
crons.daily('delete abandoned pdf uploads', { hourUTC: 9, minuteUTC: 43 }, internal.pdf.uploads.deleteAbandoned, {});
crons.daily(
  'refresh course search index',
  { hourUTC: 3, minuteUTC: 41 },
  internal.courseSearch.indexing.reindexAllCourses,
  {}
);
export default crons;
