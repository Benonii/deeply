import { tool } from 'ai';

import { internal } from '../_generated/api';
import { normalizeTopic, readGoalProblem, readTopicProblem } from '../lib/courseRequests';
import { buildCourseEditTools } from './courseEditTools';
import { readModuleForTool, searchCourse } from './courseTools';
import { checkChart } from './diagram';
import { checkDiagram, countDiagramRejections } from './diagramCheck';
import { proposeSubCourse } from './subCourseProposal';
import { buildWebSearchTool } from './webSearch';
import { createCourseRequestInput, readModuleInput, searchCourseInput } from './validators';
import { drawChartInput, drawDiagramInput, showCoursesInput } from './validators';
import { searchMyCoursesInput, startSubCourseInput, writeBriefInput } from './validators';
import { offerCourseInput, offerNewChatInput } from './validators';
import { listBriefProblems, normalizeBriefDraft } from '../lib/briefs';
import { readCourseHitLink, searchCourseRows } from '../courseSearch/search';

import type { CreateCourseRequestOutcome, DrawDiagramOutcome, ShowCoursesOutcome } from '../lib/types';
import type { ProposeSubCourseOutcome, WriteBriefOutcome } from '../lib/types';
import type { OfferCourseOutcome, OfferNewChatOutcome } from '../lib/types';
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
      const search = await searchCourseRows(actionContext, { ownerId: userId, query, courseId: learnerCourseId });
      return search.kind === 'searched'
        ? { hits: search.hits.map(toCourseHit) }
        : { hits: searchCourse(course, query) };
    }
  });
}

async function readOtherCourseModule(toolContext: ChatToolContext, courseId: string, module: string) {
  const owned = await toolContext.actionContext.runQuery(internal.courseSearch.search.readOwnedCourseSource, {
    ownerId: toolContext.userId,
    courseId
  });
  if (!owned) return { kind: 'missingCourse' as const };
  const outcome = readModuleForTool(owned.source, module);
  if (outcome.kind !== 'module' || !owned.courseChatId) return outcome;
  const link = readCourseHitLink(owned.courseChatId, outcome.moduleNumber);
  return { ...outcome, citeAs: `[Module ${outcome.moduleNumber} of ${owned.source.title}](${link})` };
}

function buildReadModuleTool(toolContext: ChatToolContext, course: CourseSource | null) {
  return tool({
    description:
      "Read the full text of one module. Leave out courseId for this chat's course, when the answer is in a module other than the one open in the pane. Pass courseId to read a module of another course of theirs that search_my_courses found; the answer then must end with its citeAs link.",
    inputSchema: readModuleInput,
    execute: async ({ module, courseId }) => {
      if (courseId && courseId !== toolContext.learnerCourseId)
        return readOtherCourseModule(toolContext, courseId, module);
      return course ? readModuleForTool(course, module) : { kind: 'missingCourse' as const };
    }
  });
}

export function buildChatTools(toolContext: ChatToolContext) {
  const { actionContext, userId, chatId, course, editScope } = toolContext;
  return {
    read_module: buildReadModuleTool(toolContext, course),
    web_search: buildWebSearchTool(),
    ...(course ? { search_course: buildSearchCourseTool(toolContext, course) } : {}),
    write_brief: tool({
      description:
        'Save a one-page brief on the subject of this chat, written only from what web_search found, or only from material the person sent. It opens beside the chat. A chat holds one brief, so calling it again rewrites that brief. Returns saved, or the problems to fix.',
      inputSchema: writeBriefInput,
      execute: async ({ basis, ...draft }): Promise<WriteBriefOutcome> => {
        const normalized = normalizeBriefDraft(draft);
        const problems = listBriefProblems(normalized, basis);
        if (problems.length > 0) return { kind: 'rejected', problems };
        const saved = await actionContext.runMutation(internal.briefs.save, { ownerId: userId, chatId, ...normalized });
        if (saved.kind === 'refused') return { kind: 'rejected', problems: [saved.problem] };
        return { kind: 'saved', briefId: saved.briefId, title: normalized.title, isRewrite: saved.isRewrite };
      }
    }),
    search_my_courses: tool({
      description:
        'Search every course this person owns, by meaning and by exact words. Returns up to 5 matching sections, glossary terms and quoted claims, each with its course title, courseId, module number and the chat that course lives in.',
      inputSchema: searchMyCoursesInput,
      execute: async ({ query }) => {
        const search = await searchCourseRows(actionContext, { ownerId: userId, query });
        return { hits: search.kind === 'searched' ? search.hits : [] };
      }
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
      execute: async ({ topic, goal }): Promise<CreateCourseRequestOutcome> => {
        const normalizedTopic = normalizeTopic(topic);
        const topicProblem = readTopicProblem(normalizedTopic);
        if (topicProblem) return { kind: 'rejected', problem: topicProblem };

        const normalizedGoal = goal?.trim() ?? '';
        const goalProblem = readGoalProblem(normalizedGoal);
        if (goalProblem) return { kind: 'rejected', problem: goalProblem };

        const placement = await actionContext.runMutation(internal.courseRequests.createInChat, {
          ownerId: userId,
          chatId,
          topic: normalizedTopic,
          ...(normalizedGoal ? { goal: normalizedGoal } : {}),
          origin: 'chat'
        });
        return { kind: 'created', topic: normalizedTopic, ...placement };
      }
    }),
    offer_course: tool({
      description:
        'Offer the person a course on a topic. It does not start anything: the person sees a card and builds the course or says not now. Use it when they want to be able to do something, or after several follow-ups on a brief. Returns offered, or the problem. After offered, ask in one short sentence whether they want it, then stop.',
      inputSchema: offerCourseInput,
      execute: async ({ topic, goal }): Promise<OfferCourseOutcome> => {
        const normalizedTopic = normalizeTopic(topic);
        const topicProblem = readTopicProblem(normalizedTopic);
        if (topicProblem) return { kind: 'rejected', problem: topicProblem };
        const normalizedGoal = goal?.trim() ?? '';
        const goalProblem = readGoalProblem(normalizedGoal);
        if (goalProblem) return { kind: 'rejected', problem: goalProblem };
        return { kind: 'offered', topic: normalizedTopic, ...(normalizedGoal ? { goal: normalizedGoal } : {}) };
      }
    }),
    offer_new_chat: tool({
      description:
        'Offer to ask a question in a new chat of its own, because it is about a different subject than this chat. The person sees a button that starts the new chat with the question. Call it after answering the question briefly.',
      inputSchema: offerNewChatInput,
      execute: async ({ question }): Promise<OfferNewChatOutcome> => {
        const trimmedQuestion = question.trim();
        if (trimmedQuestion.length < 2) return { kind: 'rejected', problem: 'The question is empty.' };
        return { kind: 'offered', question: trimmedQuestion };
      }
    }),
    start_sub_course: tool({
      description:
        "Offer the person a sub-course that goes deeper on one side topic of this chat's course. It does not start anything: the person sees a card with the topic and confirms or cancels it. Returns proposed, or the problem. After proposed, the sub-course does not exist yet, so ask them in one short sentence to confirm it on the card.",
      inputSchema: startSubCourseInput,
      execute: async (request): Promise<ProposeSubCourseOutcome> => proposeSubCourse(toolContext, request)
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
