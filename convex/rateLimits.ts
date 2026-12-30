import { HOUR, MINUTE, RateLimiter } from '@convex-dev/rate-limiter';
import { components } from './_generated/api';

export const rateLimiter = new RateLimiter(components.rateLimiter, {
  chatTurnPerUser: { kind: 'token bucket', rate: 10, period: MINUTE, capacity: 5 },
  askGlobal: { kind: 'token bucket', rate: 600, period: HOUR, capacity: 120, shards: 4 },
  explainBackGlobal: { kind: 'token bucket', rate: 900, period: HOUR, capacity: 180, shards: 4 },
  simplify: { kind: 'token bucket', rate: 12, period: MINUTE, capacity: 6 },
  simplifyGlobal: { kind: 'token bucket', rate: 300, period: MINUTE, shards: 4 },
  courseSearch: { kind: 'token bucket', rate: 60, period: MINUTE, capacity: 20 },
  courseSearchGlobal: { kind: 'token bucket', rate: 1200, period: MINUTE, capacity: 240, shards: 4 },
  generateCourse: { kind: 'fixed window', rate: 3, period: HOUR },
  generateCourseDaily: { kind: 'fixed window', rate: 10, period: 24 * HOUR },
  generateCourseGlobal: { kind: 'fixed window', rate: 30, period: HOUR },
  chatMessageGlobal: { kind: 'token bucket', rate: 600, period: MINUTE, capacity: 120, shards: 4 },
  transcribeGlobal: { kind: 'token bucket', rate: 600, period: HOUR, capacity: 120, shards: 4 },
  chatImageUpload: { kind: 'token bucket', rate: 60, period: HOUR, capacity: 20 },
  profilePhotoUpload: { kind: 'token bucket', rate: 20, period: HOUR, capacity: 5 },
  checkout: { kind: 'fixed window', rate: 10, period: HOUR },
  agentKeyCreate: { kind: 'fixed window', rate: 10, period: HOUR },
  agentCall: { kind: 'token bucket', rate: 120, period: MINUTE, capacity: 40 },
  agentCallGlobal: { kind: 'token bucket', rate: 3000, period: MINUTE, capacity: 600, shards: 4 },
  walletCreateGlobal: { kind: 'token bucket', rate: 300, period: HOUR, capacity: 100 },
  oauthClientRegisterGlobal: { kind: 'token bucket', rate: 600, period: HOUR, capacity: 120 }
});
