import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';

import { internal } from '../_generated/api';
import { httpAction } from '../_generated/server';
import { createAuth } from '../auth';
import { hashAgentKeySecret, readBearerCredential } from '../lib/agentKeys';
import { buildBearerChallenge, hasMcpAudience, MCP_SCOPE, readMcpResourceURL, readSiteURL } from '../lib/mcpOAuth';
import { buildAgentServer } from './server';
import { AGENT_TOOLS } from './tools';

import type { ActionCtx } from '../_generated/server';
import type { AgentKeyAuthResult, CallerAuthResult } from '../lib/types';

const SERVER_ERROR_CODE = -32000;
const UNAUTHORIZED_CODE = -32001;
const RATE_LIMITED_CODE = -32002;

const MISSING_CREDENTIAL_MESSAGE =
  'Not signed in. Connect this server from your MCP client to sign in with your account, or send Authorization: Bearer <key> with a key made on the Account page of the web app.';

const MALFORMED_KEY_MESSAGE =
  'That API key is not valid. Copy the whole key from the Account page of the web app, or make a new one there.';

const REJECTED_ACCESS_TOKEN_MESSAGE =
  'That access token is not valid for this server. It may have expired or been revoked. Sign in again from your MCP client.';

const REJECTED_KEY_MESSAGES: Record<Exclude<AgentKeyAuthResult['status'], 'authenticated' | 'rateLimited'>, string> = {
  unknownKey: 'That API key does not exist. Make a new one on the Account page of the web app.',
  revokedKey: 'That API key was revoked. Make a new one on the Account page of the web app.'
};

function jsonRpcErrorResponse(status: number, code: number, message: string, headers: HeadersInit): Response {
  return Response.json({ jsonrpc: '2.0', id: null, error: { code, message } }, { status, headers });
}

function unauthorizedResponse(message: string, hasRejectedToken: boolean): Response {
  return jsonRpcErrorResponse(401, UNAUTHORIZED_CODE, message, {
    'www-authenticate': buildBearerChallenge(readSiteURL(), hasRejectedToken)
  });
}

function rateLimitedResponse(retryAfterMs: number, subject: string): Response {
  const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  const unit = retryAfterSeconds === 1 ? 'second' : 'seconds';
  return jsonRpcErrorResponse(
    429,
    RATE_LIMITED_CODE,
    `Too many calls on this ${subject}. Try again in ${retryAfterSeconds} ${unit}.`,
    { 'retry-after': String(retryAfterSeconds) }
  );
}

async function authenticateAgentKey(actionContext: ActionCtx, secret: string): Promise<CallerAuthResult> {
  const authResult = await actionContext.runMutation(internal.agentKeys.authenticate, {
    secretHash: await hashAgentKeySecret(secret)
  });
  if (authResult.status === 'rateLimited')
    return { status: 'rejected', response: rateLimitedResponse(authResult.retryAfterMs, 'key') };
  if (authResult.status !== 'authenticated') {
    return { status: 'rejected', response: unauthorizedResponse(REJECTED_KEY_MESSAGES[authResult.status], true) };
  }
  return { status: 'authenticated', userId: authResult.userId };
}

async function authenticateAccessToken(actionContext: ActionCtx, token: string): Promise<CallerAuthResult> {
  const check = await createAuth(actionContext).api.checkMcpAccessToken({ body: { token } });
  if (
    check.status !== 'active' ||
    !hasMcpAudience(check.audience, readMcpResourceURL(readSiteURL())) ||
    !check.scopes.includes(MCP_SCOPE)
  ) {
    return { status: 'rejected', response: unauthorizedResponse(REJECTED_ACCESS_TOKEN_MESSAGE, true) };
  }
  const admission = await actionContext.runMutation(internal.agentKeys.admitAccessTokenCall, {
    clientId: check.clientId
  });
  if (admission.status === 'rateLimited') {
    return { status: 'rejected', response: rateLimitedResponse(admission.retryAfterMs, 'connection') };
  }
  return { status: 'authenticated', userId: check.userId };
}

async function authenticateCaller(actionContext: ActionCtx, request: Request): Promise<CallerAuthResult> {
  const credential = readBearerCredential(request.headers.get('authorization'));
  if (credential.kind === 'missing') {
    return { status: 'rejected', response: unauthorizedResponse(MISSING_CREDENTIAL_MESSAGE, false) };
  }
  if (credential.kind === 'malformed') {
    return { status: 'rejected', response: unauthorizedResponse(MALFORMED_KEY_MESSAGE, true) };
  }
  if (credential.kind === 'agentKey') return authenticateAgentKey(actionContext, credential.secret);
  return authenticateAccessToken(actionContext, credential.token);
}

export const handleAgentRequest = httpAction(async (actionContext, request) => {
  const caller = await authenticateCaller(actionContext, request);
  if (caller.status === 'rejected') return caller.response;

  const server = buildAgentServer(AGENT_TOOLS, { actionContext, userId: caller.userId });
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await server.connect(transport);
  return await transport.handleRequest(request);
});

export const rejectAgentStream = httpAction(async () =>
  jsonRpcErrorResponse(405, SERVER_ERROR_CODE, 'This endpoint only takes POST.', { allow: 'POST' })
);
