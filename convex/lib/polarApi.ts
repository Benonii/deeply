import { POLAR_API_URLS, POLAR_API_VERSION } from './polarCatalog';

import type { PolarRequest, PolarResponse, PolarServer } from './polarTypes';

const ERROR_TEXT_LIMIT = 500;

export function isPolarServer(serverName: string): serverName is PolarServer {
  return Object.keys(POLAR_API_URLS).includes(serverName);
}

function readPolarBaseURL(): string {
  const server = process.env.POLAR_SERVER ?? 'sandbox';
  if (!isPolarServer(server)) throw new Error(`POLAR_SERVER must be sandbox or production, not ${server}`);
  return process.env.POLAR_API_URL ?? POLAR_API_URLS[server];
}

function readResponseBody(text: string): unknown {
  return text ? JSON.parse(text) : null;
}

export async function sendPolarRequest(baseURL: string, token: string, request: PolarRequest): Promise<PolarResponse> {
  try {
    const response = await fetch(`${baseURL}${request.path}`, {
      method: request.method,
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        accept: 'application/json',
        'polar-version': POLAR_API_VERSION
      },
      body: request.body === undefined ? undefined : JSON.stringify(request.body)
    });
    const text = await response.text();
    if (!response.ok) return { kind: 'failed', status: response.status, message: text.slice(0, ERROR_TEXT_LIMIT) };
    return { kind: 'accepted', body: readResponseBody(text) };
  } catch (error) {
    return { kind: 'failed', status: 0, message: error instanceof Error ? error.message : String(error) };
  }
}

export async function requestPolar(request: PolarRequest): Promise<PolarResponse> {
  const token = process.env.POLAR_ORGANIZATION_TOKEN;
  if (!token) return { kind: 'failed', status: 0, message: 'POLAR_ORGANIZATION_TOKEN is not set' };
  return await sendPolarRequest(readPolarBaseURL(), token, request);
}
