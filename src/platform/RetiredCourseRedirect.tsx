import { useEffect } from 'react';
import { useConvexAuth } from 'convex/react';
import { navigateTo } from '@farm.js/core/client';

import { useConvertRetiredCourses } from '../chat/chatHooks';
import { useConvexClient } from './convexClient';
import { CourseSkeleton } from './CourseSkeleton';
import { HOME_PATH, readRetiredCourseRedirect } from './retiredCourseRedirect';

interface RetiredCourseRedirectProps {
  courseId: string;
  moduleId?: string;
}

function goHome() {
  navigateTo(HOME_PATH, { replace: true });
}

function ConnectedRetiredCourseRedirect({ courseId, moduleId }: RetiredCourseRedirectProps) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const convertRetiredCourses = useConvertRetiredCourses();
  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) return goHome();
    convertRetiredCourses()
      .then((converted) => navigateTo(readRetiredCourseRedirect(converted, courseId, moduleId), { replace: true }))
      .catch(goHome);
  }, [isLoading, isAuthenticated, convertRetiredCourses, courseId, moduleId]);
  return <CourseSkeleton />;
}

function OfflineRedirect() {
  useEffect(goHome, []);
  return null;
}

export const RetiredCourseRedirect = ({ courseId, moduleId }: RetiredCourseRedirectProps) => {
  const client = useConvexClient();
  if (!client) return <OfflineRedirect />;
  return <ConnectedRetiredCourseRedirect courseId={courseId} moduleId={moduleId} />;
};
