import { readStageInstruction } from '../lib/courseRequests';
import { SERVER_BUILD_NOTE } from '../lib/serverBuilds';
import { listParentLines } from './parentText';

import type { CourseRequestView, EngineStateView } from '../lib/types';

const MODULE_ID_COLUMN = 24;

function readNextStep(request: CourseRequestView): string {
  const isServerBuilding = request.isServerBuilt && request.status !== 'published' && request.status !== 'failed';
  return isServerBuilding ? SERVER_BUILD_NOTE : readStageInstruction(request.status);
}

function listBriefLines(brief: CourseRequestView['brief']): string[] {
  if (!brief) return [];
  return [
    `Started from a brief: ${brief.title}. The learner read it first, so build on it. Its sources are a good start for research:`,
    ...brief.sources.map((source) => `  - ${source.title}: ${source.url}`)
  ];
}

function listRequestLines(request: CourseRequestView): string[] {
  return [
    `Request id: ${request.id}`,
    `Topic: ${request.topic}`,
    ...(request.goal ? [`Goal: ${request.goal}`] : []),
    `Status: ${request.status}`,
    `Steps done: ${request.stepsDone.length > 0 ? request.stepsDone.join(', ') : 'none yet'}`,
    `Started by: ${request.origin}`,
    ...(request.isServerBuilt ? ['Built by: Deeply, because no Claude picked it up in time'] : []),
    `Started at: ${new Date(request.createdAt).toISOString()}`,
    `Updated at: ${new Date(request.updatedAt).toISOString()}`,
    ...(request.courseId ? [`Course id: ${request.courseId}`] : []),
    ...(request.error ? [`Error: ${request.error}`] : []),
    ...listParentLines(request.parent),
    ...listBriefLines(request.brief)
  ];
}

export function describeCourseRequest(request: CourseRequestView): string {
  return [...listRequestLines(request), '', `Next: ${readNextStep(request)}`].join('\n');
}

export function describeEngineState(state: EngineStateView): string {
  const { request, course, modules } = state;
  return [
    ...listRequestLines(request),
    `Sources stored: ${state.sourceCount}`,
    ...(course
      ? [
          `Course: ${course.slug} (${course.status}, ${course.challengeCount} challenges)`,
          'Modules:',
          ...modules.map(
            (courseModule) =>
              `  ${courseModule.n}. ${courseModule.id.padEnd(MODULE_ID_COLUMN)} ${courseModule.status.padEnd(8)} ${courseModule.attempts} attempt(s)${courseModule.isUnverified ? ', unverified' : ''}`
          )
        ]
      : []),
    '',
    `Next: ${readNextStep(request)}`
  ].join('\n');
}

export function summarizeCourseRequest(request: CourseRequestView): string {
  const parent = request.parent ? `  (sub-course of ${request.parent.title})` : '';
  const builder = request.isServerBuilt ? '  (built by Deeply)' : '';
  return `${request.id}  ${request.status.padEnd(11)}  ${request.topic}${parent}${builder}`;
}
