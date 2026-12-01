import { createEndpoint } from '@farm.js/core/api';
import { forwardToConvexSite } from '@/lib/convexSite';

export const POST = createEndpoint(async ({ request }) => forwardToConvexSite(request, '/transcribe/live'));
