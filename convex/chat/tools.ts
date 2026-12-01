import { tool } from 'ai';

import { internal } from '../_generated/api';
import { normalizeTopic, readGoalProblem, readTopicProblem } from '../lib/courseRequests';
import { buildCourseEditTools } from './courseEditTools';
import { readModuleForTool, searchCourse } from './courseTools';
import { checkChart, checkDiagram } from './diagram';
import { createCourseRequestInput, readModuleInput, searchCourseInput } from './validators';
import { drawChartInput, drawDiagramInput, showCoursesInput } from './validators';

import type { CreateCourseRequestOutcome, DrawDiagramOutcome, ShowCoursesOutcome } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { ChatToolContext } from './types';

function buildCourseTools(course: CourseSource) {
  return {
    read_module: tool({
      description:
        "Read the full text of one module of this chat's course. Use it when the answer is in a module other than the one open in the pane.",
      inputSchema: readModuleInput,
      execute: async ({ module }) => readModuleForTool(course, module)
    }),
    search_course: tool({
      description:
        "Search this chat's course and its research claims for a few words. Returns the best matching sections and quoted claims, with their module numbers.",
      inputSchema: searchCourseInput,
      execute: async ({ query }) => ({ hits: searchCourse(course, query) })
    })
  };
}

export function buildChatTools({ actionContext, userId, chatId, course, editScope }: ChatToolContext) {
  return {
    ...(course ? buildCourseTools(course) : {}),
    ...(editScope ? buildCourseEditTools({ actionContext, ownerId: userId, scope: editScope }) : {}),
    draw_diagram: tool({
      description:
        'Draw an interactive diagram in the chat: boxes on a grid joined by arrows, plus steps the person clicks through. Each step highlights the boxes and arrows it talks about. Returns drawn, or the problems to fix.',
      inputSchema: drawDiagramInput,
      execute: async (diagram): Promise<DrawDiagramOutcome> => checkDiagram(diagram)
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
