import { generateText, stepCountIs, tool } from 'ai';
import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction, internalMutation, internalQuery } from './_generated/server';
import { recordModelUsage } from './chat/meter';
import { buildWebSearchTool } from './chat/webSearch';
import { BRIEF_MATERIAL_RULE } from './lib/briefRules';
import { findMissingAPIKey, selectModel } from './lib/model';
import { FINDER_TOOLS } from './mcp/finderTools';
import { MODULE_TOOLS } from './mcp/moduleTools';
import { PUBLISH_TOOLS } from './mcp/publishTools';
import { RESEARCH_TOOLS } from './mcp/researchTools';

import type { Doc, Id } from './_generated/dataModel';
import type { AgentTool, AgentToolContext } from './mcp/types';

const MAX_STEPS = 40;
const MAX_OUTPUT_TOKENS = 32_000;
const ENGINE_TOOLS: readonly AgentTool[] = [...RESEARCH_TOOLS, ...MODULE_TOOLS, ...FINDER_TOOLS, ...PUBLISH_TOOLS];
const SKIPPED_TOOL_NAMES = new Set(['submit_challenges']);
const UNFINISHED_ERROR = 'The brief could not be finished. Ask again to retry.';

function toEngineTool(agentTool: AgentTool, context: AgentToolContext) {
  return tool({
    description: agentTool.description,
    inputSchema: agentTool.inputSchema,
    execute: async (input: unknown) => {
      const answer = await agentTool.call(input, context);
      return answer.status === 'ok' ? answer.text : `Failed: ${answer.message}`;
    }
  });
}

function buildEngineTools(context: AgentToolContext) {
  const engineTools = Object.fromEntries(
    ENGINE_TOOLS.filter((agentTool) => !SKIPPED_TOOL_NAMES.has(agentTool.name)).map((agentTool) => [
      agentTool.name,
      toEngineTool(agentTool, context)
    ])
  );
  return { web_search: buildWebSearchTool(), ...engineTools };
}

function readChatLink(chatId: Id<'chats'> | undefined): string {
  const siteURL = (process.env.SITE_URL ?? 'https://deeply.example').replace(/\/+$/, '');
  return chatId ? `${siteURL}/chat/${chatId}` : `${siteURL}/`;
}

export function buildEnginePrompt(request: Doc<'courseRequests'>): string {
  const material = request.material ?? '';
  const researchSteps =
    material.length > 0
      ? [
          `1. Read the person's material below. Search the web only to find the video and article.`,
          `2. Call submit_research with the material as one source, url ${readChatLink(request.chatId)}.`
        ]
      : [
          '1. Search the web 3 to 6 times. Prefer official documentation and respected sources over forums.',
          '2. Call submit_research with every page you kept, each claim quoted word for word with its URL.'
        ];
  return [
    'You build a Deeply brief: a single-page course that answers one question. It goes through the same course engine and the same checks as a full course. Nobody is watching and nobody answers questions, so make every choice yourself.',
    '',
    `Request id: ${request._id}`,
    `Question: ${request.topic}`,
    ...(request.goal ? [`What the person wants: ${request.goal}`] : []),
    '',
    'Work through these steps with the tools, in order:',
    ...researchSteps,
    '3. Call submit_concept_map with exactly one module.',
    '4. Call get_module_brief for that module and follow every rule it gives.',
    '5. For the main concept, call find_videos, judge the candidates, and call score_videos. Paste the block it returns.',
    '6. Call submit_module with the pack and the check submission. If it fails, fix every note and send it again.',
    '7. Call publish_course with a short title naming the subject, a one-line tagline and a two-sentence summary. Leave brand out.',
    'Stop once publish_course succeeds. Write in simple words for a curious reader who is new to the subject.',
    ...(material.length > 0 ? ['', BRIEF_MATERIAL_RULE, '', '<material>', material, '</material>'] : [])
  ].join('\n');
}

export const readRequest = internalQuery({
  args: { requestId: v.id('courseRequests') },
  handler: async (context, { requestId }) => await context.db.get(requestId)
});

export const failRequest = internalMutation({
  args: { requestId: v.id('courseRequests'), error: v.string() },
  handler: async (context, { requestId, error }) => {
    const request = await context.db.get(requestId);
    if (!request || request.status === 'published') return;
    await context.db.patch(requestId, {
      status: 'failed',
      error,
      updatedAt: Date.now()
    });
    if (request.courseId) await context.db.patch(request.courseId, { status: 'failed', error });
  }
});

export const build = internalAction({
  args: { requestId: v.id('courseRequests') },
  handler: async (actionContext, { requestId }) => {
    const request = await actionContext.runQuery(internal.briefEngine.readRequest, { requestId });
    if (!request || request.size !== 'brief' || request.status !== 'queued') return;
    const missingKeyName = findMissingAPIKey();
    if (missingKeyName) {
      await actionContext.runMutation(internal.briefEngine.failRequest, {
        requestId,
        error: `${missingKeyName} is not set on this deployment.`
      });
      return;
    }
    const { model, providerOptions } = selectModel('medium');
    try {
      const generated = await generateText({
        model,
        providerOptions,
        prompt: buildEnginePrompt(request),
        tools: buildEngineTools({ actionContext, userId: request.ownerId }),
        stopWhen: stepCountIs(MAX_STEPS),
        maxOutputTokens: MAX_OUTPUT_TOKENS
      });
      await recordModelUsage(actionContext, {
        userId: request.ownerId,
        kind: 'serverCourseBuild',
        reference: `brief:${requestId}`,
        usage: generated.totalUsage
      });
    } catch (error) {
      console.error('brief engine failed', error);
    }
    const finished = await actionContext.runQuery(internal.briefEngine.readRequest, { requestId });
    if (finished?.status !== 'published')
      await actionContext.runMutation(internal.briefEngine.failRequest, {
        requestId,
        error: UNFINISHED_ERROR
      });
  }
});
