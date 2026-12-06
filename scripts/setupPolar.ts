import { sendPolarRequest, isPolarServer } from '../convex/lib/polarApi.ts';
import { POLAR_API_URLS } from '../convex/lib/polarCatalog.ts';
import { archivePacks, ensureBenefit, ensureMeter, ensureProduct, pointWebhook } from './polarSetup.ts';

import type { PolarRequest } from '../convex/lib/polarTypes.ts';
import type { PolarSetupClient, PolarSetupOptions } from './types.ts';

const SERVER_FLAG = '--server';
const WEBHOOK_URL_FLAG = '--webhook-url';
const ARCHIVE_PACKS_FLAG = '--archive-packs';
const DRY_RUN_FLAG = '--dry-run';

function readFlagValue(commandArguments: string[], flag: string): string | undefined {
  const flagIndex = commandArguments.indexOf(flag);
  return flagIndex === -1 ? undefined : commandArguments[flagIndex + 1];
}

function readOptions(commandArguments: string[]): PolarSetupOptions {
  const server = readFlagValue(commandArguments, SERVER_FLAG) ?? '';
  if (!isPolarServer(server)) throw new Error(`${SERVER_FLAG} must be sandbox or production`);
  return {
    server,
    webhookURL: readFlagValue(commandArguments, WEBHOOK_URL_FLAG),
    shouldArchivePacks: commandArguments.includes(ARCHIVE_PACKS_FLAG),
    isDryRun: commandArguments.includes(DRY_RUN_FLAG)
  };
}

async function sendOrThrow(baseURL: string, token: string, request: PolarRequest): Promise<unknown> {
  const response = await sendPolarRequest(baseURL, token, request);
  if (response.kind === 'failed')
    throw new Error(`${request.method} ${request.path} failed with ${response.status}: ${response.message}`);
  return response.body;
}

function createClient(options: PolarSetupOptions, token: string): PolarSetupClient {
  const baseURL = POLAR_API_URLS[options.server];
  return {
    read: (path) => sendOrThrow(baseURL, token, { method: 'GET', path }),
    write: async (request, placeholderID) => {
      const label = options.isDryRun ? 'Would send' : 'Sending';
      console.log(`${label} ${request.method} ${baseURL}${request.path}\n${JSON.stringify(request.body, null, 2)}`);
      if (options.isDryRun) return { id: placeholderID };
      return await sendOrThrow(baseURL, token, request);
    }
  };
}

async function setUpPolar(commandArguments: string[]): Promise<void> {
  const options = readOptions(commandArguments);
  const token = process.env.POLAR_SETUP_TOKEN;
  if (!token) throw new Error('Set POLAR_SETUP_TOKEN to an organization access token');
  const client = createClient(options, token);
  const meterID = await ensureMeter(client);
  const benefitID = await ensureBenefit(client, meterID);
  const productID = await ensureProduct(client, meterID, benefitID);
  if (options.webhookURL) await pointWebhook(client, options.webhookURL);
  if (options.shouldArchivePacks) await archivePacks(client);
  console.log(`\nMeter ${meterID}\nBenefit ${benefitID}\nProduct ${productID}\n`);
  console.log('Set on the Convex deployment:');
  console.log(`npx convex env set POLAR_SERVER ${options.server}`);
  console.log(`npx convex env set POLAR_PAYG_PRODUCT_ID ${productID}`);
  console.log('POLAR_ORGANIZATION_TOKEN and POLAR_WEBHOOK_SECRET must also be set.');
}

await setUpPolar(process.argv.slice(2));
