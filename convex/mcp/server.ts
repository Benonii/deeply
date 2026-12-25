import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { ZodType } from 'zod';
import type { AgentTool, AgentToolContext, AgentToolDefinition, AgentToolResult } from './types';

const SERVER_NAME = 'deeply';
const SERVER_VERSION = '1.0.0';

const SERVER_INSTRUCTIONS = [
  'Deeply turns a topic into a course the person can learn from in the browser.',
  'You do the research, the planning and the writing. Deeply validates every step with code, runs the checks and stores the result.',
  'The steps run in order: start_course, submit_research, submit_concept_map, then per module get_module_brief and submit_module, then publish_course.',
  'While writing a module, find_videos and score_videos pick its video, vet_articles and score_articles pick its reading.',
  'submit_challenges is optional and belongs before publish_course.',
  'Every tool answers with the next step. Read course_status for one request, or list_course_requests for the recent ones.',
  'To answer from what a finished course teaches, call list_courses, then read_course for the whole course as Markdown or read_course_module for one module.',
  'Every request belongs to the signed-in account: the one that connected this server, or the owner of the API key.'
].join(' ');

function toCallToolResult(toolResult: AgentToolResult): CallToolResult {
  if (toolResult.status === 'failed') {
    return { content: [{ type: 'text', text: toolResult.message }], isError: true };
  }
  return { content: [{ type: 'text', text: toolResult.text }] };
}

export function defineAgentTool<TInput extends ZodType>(definition: AgentToolDefinition<TInput>): AgentTool {
  const advertisedSchema: ZodType = definition.inputSchema;
  const call = async (input: unknown, context: AgentToolContext): Promise<AgentToolResult> => {
    const parsed = definition.inputSchema.safeParse(input);
    if (!parsed.success) return { status: 'failed', message: z.prettifyError(parsed.error) };
    return await definition.run(parsed.data, context);
  };
  return {
    name: definition.name,
    description: definition.description,
    inputSchema: advertisedSchema,
    call,
    registerOn: (server, context) => {
      server.registerTool(
        definition.name,
        {
          title: definition.title,
          description: definition.description,
          inputSchema: advertisedSchema
        },
        async (input) => toCallToolResult(await call(input, context))
      );
    }
  };
}

export function buildAgentServer(tools: readonly AgentTool[], context: AgentToolContext): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION }, { instructions: SERVER_INSTRUCTIONS });
  for (const tool of tools) tool.registerOn(server, context);
  return server;
}
