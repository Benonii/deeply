import type { CourseRouteParameters, CourseSection } from '../types';

export function readCourseSection(routeParameters: CourseRouteParameters): CourseSection | undefined {
  if (routeParameters.module) return { kind: 'm', id: routeParameters.module };
  if (routeParameters.page) return { kind: 'p', id: routeParameters.page };
  return undefined;
}

export function readChatPath(chatId: string): string {
  return `/chat/${encodeURIComponent(chatId)}`;
}
