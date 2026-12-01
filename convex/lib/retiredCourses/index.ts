import { convexCourse } from './convex/index';
import { crdtsCourse } from './crdts/index';

import type { RetiredCourse } from '../types';

export const RETIRED_COURSES: RetiredCourse[] = [crdtsCourse, convexCourse];
