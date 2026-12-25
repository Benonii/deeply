import { tool } from 'ai';

import { internal } from '../_generated/api';
import { normalizeTopic, readGoalProblem, readTopicProblem } from '../lib/courseRequests';
import { buildCourseEditTools } from './courseEditTools';
import { readModuleForTool, searchCourse } from './courseTools';
import { checkChart } from './diagram';
import { checkDiagram, countDiagramRejections } from './diagramCheck';
import { readSubCourseCoverage } from './subCourseCoverage';
import { proposeSubCourse } from './subCourseProposal';
import { buildWebSearchTool } from './webSearch';
import { createCourseRequestInput, readModuleInput, searchCourseInput } from './validators';
import { drawChartInput, drawDiagramInput, showCoursesInput } from './validators';
import { makeBriefInput, searchMyCoursesInput, startSubCourseInput } from './validators';
import { searchCourseRows, searchOneCourseRows } from '../courseSearch/search';

import type { CreateCourseRequestOutcome, DrawDiagramOutcome, ShowCoursesOutcome } from '../lib/types';
import type { ProposeSubCourseOutcome } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { CourseRowHit } from '../courseSearch/types';
import type { ChatToolContext } from './types';

function toCourseHit({ courseTitle, courseChatId, courseId, ...hit }: CourseRowHit) {
  return hit;
}

function buildSearchCourseTool(toolContext: ChatToolContext, course: CourseSource) {
  const { actionContext, userId, learnerCourseId } = toolContext;
  return tool({
    description:
      "Search this chat's course and its research claims, by meaning and by exact words. Returns the best matching sections, glossary terms and quoted claims, with their module numbers.",
    inputSchema: searchCourseInput,
    execute: async ({ query }) => {
      if (!learnerCourseId) return { hits: searchCourse(course, query) };
      const search = await searchOneCourseRows(actionContext, { ownerId: userId, query, courseId: learnerCourseId });
      return search.kind === 'searched'
        ? { hits: search.hits.map(toCourseHit) }
        : { hits: searchCourse(course, query) };
    }
  });
}

async function readOtherCourseModule(toolContext: ChatToolContext, courseId: string, module: string) {
  const source = await toolContext.actionContext.runQuery(internal.courseSearch.search.readOwnedCourseSource, {
    ownerId: toolContext.userId,
    courseId
  });
  if (!source) return { kind: 'missingCourse' as const };
  return readModuleForTool(source, module);
}

function buildReadModuleTool(toolContext: ChatToolContext, course: CourseSource | null) {
  return tool({
    description:
      "Read the full text of one module. Leave out courseId for this chat's course, when the answer is in a module other than the one open in the pane. Pass courseId to read a module of another course of theirs that search_my_courses found.",
    inputSchema: readModuleInput,
    execute: async ({ module, courseId }) => {
      if (courseId && courseId !== toolContext.learnerCourseId)
        return readOtherCourseModule(toolContext, courseId, module);
      return course ? readModuleForTool(course, module) : { kind: 'missingCourse' as const };
    }
  });
}

interface PlacedRequest {
  topic: string;
  goal?: string;
  size?: 'brief';
  material?: string;
}

async function placeCourseRequest(
  { actionContext, userId, chatId }: ChatToolContext,
  { topic, goal, size, material }: PlacedRequest
): Promise<CreateCourseRequestOutcome> {
  const normalizedTopic = normalizeTopic(topic);
  const topicProblem = readTopicProblem(normalizedTopic);
  if (topicProblem) return { kind: 'rejected', problem: topicProblem };
  const normalizedGoal = goal?.trim() ?? '';
  const goalProblem = readGoalProblem(normalizedGoal);
  if (goalProblem) return { kind: 'rejected', problem: goalProblem };
  const normalizedMaterial = material?.trim() ?? '';
  const placement = await actionContext.runMutation(internal.courseRequests.createInChat, {
    ownerId: userId,
    chatId,
    topic: normalizedTopic,
    ...(normalizedGoal ? { goal: normalizedGoal } : {}),
    ...(size ? { size } : {}),
    ...(normalizedMaterial ? { material: normalizedMaterial } : {}),
    origin: 'chat'
  });
  return { kind: 'created', topic: normalizedTopic, ...placement };
}

export function buildChatTools(toolContext: ChatToolContext) {
  const { actionContext, userId, chatId, course, editScope, learnerCourseId } = toolContext;
  return {
    read_module: buildReadModuleTool(toolContext, course),
    web_search: buildWebSearchTool(),
    ...(course ? { search_course: buildSearchCourseTool(toolContext, course) } : {}),
    search_my_courses: tool({
      description:
        "Search the person's other courses, by meaning and by exact words. This chat's own course is not in them, so use search_course for that one. Returns up to 5 matching sections, glossary terms and quoted claims, each with its course title, courseId, module number and the chat that course lives in.",
      inputSchema: searchMyCoursesInput,
      execute: async ({ query }) => ({
        hits: await searchCourseRows(actionContext, { ownerId: userId, query, excludeCourseId: learnerCourseId })
      })
    }),
    ...(editScope ? buildCourseEditTools({ actionContext, ownerId: userId, scope: editScope }) : {}),
    draw_diagram: tool({
      description:
        'Draw an interactive diagram in the chat: boxes on a grid joined by arrows, plus steps the person clicks through. Each step highlights the boxes and arrows it talks about. Returns drawn, or the problems to fix.',
      inputSchema: drawDiagramInput,
      execute: async (diagram, { messages }): Promise<DrawDiagramOutcome> =>
        checkDiagram(diagram, countDiagramRejections(messages))
    }),
    draw_chart: tool({
      description:
        'Draw an interactive line or bar chart of numbers in the chat. The person can tap a point to read its values and turn series on and off. Returns drawn, or the problems to fix.',
      inputSchema: drawChartInput,
      execute: async (chart): Promise<DrawDiagramOutcome> => checkChart(chart)
    }),
    create_course_request: tool({
      description:
        'Record a request for a new course on a topic. The card it returns shows the person how their own Claude picks the request up. Each chat holds one course, so when this chat already has one the request starts in a new chat and isInNewChat is true.',
      inputSchema: createCourseRequestInput,
      execute: async ({ topic, goal }): Promise<CreateCourseRequestOutcome> =>
        await placeCourseRequest(toolContext, { topic, goal })
    }),
    make_brief: tool({
      description:
        'Start a brief: a single-page course that answers one question, researched and written by the course engine and checked like a course. It opens beside the chat when ready, in a few minutes. The card it returns shows the progress. Each chat holds one course or brief, so when this chat already has one the brief starts in a new chat and isInNewChat is true.',
      inputSchema: makeBriefInput,
      execute: async ({ question, goal, material }): Promise<CreateCourseRequestOutcome> =>
        await placeCourseRequest(toolContext, { topic: question, goal, size: 'brief', material })
    }),
    start_sub_course: tool({
      description:
        "Offer the person a sub-course that goes deeper on one side topic of this chat's course. It first searches their other courses, and returns covered with that course and module when one already teaches the topic. Otherwise it does not start anything: the person sees a card with the topic and confirms or cancels it. Returns proposed, covered, or the problem. After proposed, the sub-course does not exist yet, so ask them in one short sentence to confirm it on the card.",
      inputSchema: startSubCourseInput,
      execute: async (request): Promise<ProposeSubCourseOutcome> => {
        const proposal = proposeSubCourse(toolContext, request);
        if (proposal.kind !== 'proposed') return proposal;
        const coverage = await readSubCourseCoverage(toolContext, proposal.topic);
        return coverage ? { kind: 'covered', ...coverage } : proposal;
      }
    }),
    show_courses: tool({
      description:
        'Show the person their courses and live builds as cards. The cards stay up to date on their own, so do not describe them.',
      inputSchema: showCoursesInput,
      execute: async ({ filter }): Promise<ShowCoursesOutcome> => {
        const count = await actionContext.runQuery(internal.courseCards.countForOwner, { ownerId: userId, filter });
        return { kind: 'listed', filter, count };
      }
    })
  };
}
