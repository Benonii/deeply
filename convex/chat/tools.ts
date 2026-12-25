import { tool } from 'ai';

import { internal } from '../_generated/api';
import { normalizeTopic, readGoalProblem, readTopicProblem } from '../lib/courseRequests';
import { buildCourseEditTools } from './courseEditTools';
import { readModuleForTool, searchCourse } from './courseTools';
import { checkChart, checkTable } from './diagram';
import { checkDiagram } from './diagramCheck';
import { offerSubCourse } from './subCourseOffer';
import { buildWebSearchTool } from './webSearch';
import { createCourseRequestInput, readModuleInput, searchCourseInput } from './validators';
import { drawChartInput, drawDiagramInput, drawTableInput, showCoursesInput } from './validators';
import { makeBriefInput, searchMyCoursesInput, startSubCourseInput } from './validators';
import { offerCourseInput, offerNewChatInput } from './validators';
import { readCourseHitLink, searchCourseRows } from '../courseSearch/search';

import type { CreateCourseRequestOutcome, DrawDiagramOutcome, ShowCoursesOutcome } from '../lib/types';
import type { ProposeSubCourseOutcome } from '../lib/types';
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
      "Search this chat's course and its research claims, by meaning and by exact words. Use it to find where something is taught. Returns the best matching sections, glossary terms and quoted claims, with their module numbers.",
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
  const { actionContext, userId, chatId, course, editScope } = toolContext;
  return {
    read_module: buildReadModuleTool(toolContext, course),
    web_search: buildWebSearchTool(),
    ...(course ? { search_course: buildSearchCourseTool(toolContext, course) } : {}),
    search_my_courses: tool({
      description:
        "Search every course this person owns, by meaning and by exact words. Use it when a question goes beyond this chat's course, and always before you offer a course or a sub-course. Returns up to 5 matching sections, glossary terms and quoted claims, each with its course title, courseId, module number and link. Hits from this chat's own course can be among them. When a snippet is too short to be sure, read the module with read_module and the hit's courseId. When another course answers or covers the question, always link it in your reply with the hit's own link, like [Module 3 of Course title](/chat/...), also after read_module. A hit with no link gets its title only.",
      inputSchema: searchMyCoursesInput,
      execute: async ({ query }) => {
        const search = await searchCourseRows(actionContext, { ownerId: userId, query });
        return { hits: search.kind === 'searched' ? search.hits : [] };
      }
    }),
    ...(editScope ? buildCourseEditTools({ actionContext, ownerId: userId, scope: editScope }) : {}),
    draw_diagram: tool({
      description:
        'Draw a diagram in the chat: boxes joined by arrows, plus optional steps the person clicks through. Good for a process, a decision with branches, a cycle, one thing reaching many, a hierarchy or a structure. Give the boxes and arrows; the app arranges them to fit the screen, so do not work out positions. Each step lights up the boxes and arrows it names, so name the ones its text talks about. Boxes and arrows that no step names are still drawn. Returns drawn, or rejected with the ids to fix; then fix those and call it again.',
      inputSchema: drawDiagramInput,
      execute: async (diagram): Promise<DrawDiagramOutcome> => checkDiagram(diagram)
    }),
    draw_chart: tool({
      description:
        'Draw an interactive line or bar chart of numbers in the chat. The person can tap a point to read its values and turn series on and off. Returns drawn, or the problems to fix.',
      inputSchema: drawChartInput,
      execute: async (chart): Promise<DrawDiagramOutcome> => checkChart(chart)
    }),
    draw_table: tool({
      description:
        'Draw a table card in the chat, with one labelled row per thing and one column per point. Use it when the person asks for a table, a comparison or pros and cons. The exception is a chat with no course where they want help choosing between options: make_brief answers that. Also use it without being asked when your answer in the chat compares two or more things on the same points. Never write a markdown table or line up text with pipes. The table carries the comparison, so write at most two short sentences around it and do not repeat its cells. Returns drawn, or the problems to fix.',
      inputSchema: drawTableInput,
      execute: async (table): Promise<DrawDiagramOutcome> => checkTable(table)
    }),
    create_course_request: tool({
      description:
        "Record a request for a new course on a topic. Call it once, when the person asks for a course, or when this chat has no course and they want a skill or a goal that takes hours. To turn the brief in this chat into a course, use the brief's subject as the topic. The card it returns shows the person how their own Claude picks the request up, so add at most one short sentence. Each chat holds one course, so when this chat already has one the request starts in a new chat and isInNewChat is true: say that it has its own chat now.",
      inputSchema: createCourseRequestInput,
      execute: async ({ topic, goal }): Promise<CreateCourseRequestOutcome> =>
        await placeCourseRequest(toolContext, { topic, goal })
    }),
    make_brief: tool({
      description:
        'Start a brief: a single-page course that answers one question, researched and written by the course engine and checked like a course. It opens beside the chat when ready, in a few minutes. When this chat already holds a course or a brief, call it only when the person asks for a brief, and answer their question here instead. Also use it when the person asks to organize, summarize or write up material they sent, such as photos of notes, pasted text or files, as a document. If they say more material is coming, acknowledge each part in one short sentence and call this once it is all there. The card it returns shows the progress, so after it say only, in one short sentence, that the brief is being written. Each chat holds one course or brief, so when this chat already has one the brief starts in a new chat and isInNewChat is true: say that it has its own chat now.',
      inputSchema: makeBriefInput,
      execute: async ({ question, goal, material }): Promise<CreateCourseRequestOutcome> =>
        await placeCourseRequest(toolContext, { topic: question, goal, size: 'brief', material })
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
        'Offer to ask a question in a new chat of its own, because it is about a different subject than this chat. The person sees a button that starts the new chat with the question. Call it after you have answered the question in full here, never in place of the answer.',
      inputSchema: offerNewChatInput,
      execute: async ({ question }): Promise<OfferNewChatOutcome> => {
        const trimmedQuestion = question.trim();
        if (trimmedQuestion.length < 2) return { kind: 'rejected', problem: 'The question is empty.' };
        return { kind: 'offered', question: trimmedQuestion };
      }
    }),
    start_sub_course: tool({
      description:
        "Offer the person a sub-course that goes deeper on one side topic of this chat's course. Use it when they ask to go deeper, or keep asking about a side topic the course only touches. Answer their question in the chat first. Offer each topic once. It first looks for the topic in their other courses, and returns covered with the match and its link when one mentions it: then name that course and its module in one sentence, and the card can still start a sub-course. Otherwise the person sees a card with the topic and confirms or cancels it. Returns proposed, covered, or the problem. otherCourses noMatch means none of their other courses mentions every word of the topic. After proposed, the sub-course does not exist yet, so ask them in one short sentence to confirm it on the card, and never say it is started, ready or being built.",
      inputSchema: startSubCourseInput,
      execute: async (request): Promise<ProposeSubCourseOutcome> => offerSubCourse(toolContext, request)
    }),
    show_courses: tool({
      description:
        'Show the person their courses and live builds as cards. Use it when they ask what courses they have, how a build is going, or to see one. The cards stay up to date on their own, so do not describe them.',
      inputSchema: showCoursesInput,
      execute: async ({ filter }): Promise<ShowCoursesOutcome> => {
        const count = await actionContext.runQuery(internal.courseCards.countForOwner, { ownerId: userId, filter });
        return { kind: 'listed', filter, count };
      }
    })
  };
}
