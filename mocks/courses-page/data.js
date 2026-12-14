const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const MOCK_COURSES = [
  {
    title: 'How Convex runs a query',
    icon: 'database',
    color: '#5b7bd5',
    status: 'ready',
    conceptsPassed: 14,
    conceptCount: 22,
    moduleCount: 7,
    openedAgo: 2 * HOUR,
    subCourses: [
      { title: 'Indexes and range scans', icon: 'database', conceptsPassed: 5, conceptCount: 6, openedAgo: 3 * HOUR },
      { title: 'Why queries are deterministic', icon: 'lock', conceptsPassed: 1, conceptCount: 4, openedAgo: 2 * DAY }
    ]
  },
  {
    title: 'Transformers from the ground up',
    icon: 'brain',
    color: '#8a6fc4',
    status: 'building',
    stepsDone: 4,
    stepCount: 7,
    moduleCount: 9,
    openedAgo: 25 * MINUTE,
    subCourses: []
  },
  {
    title: 'TCP congestion control',
    icon: 'network',
    color: '#3f9a8a',
    status: 'ready',
    conceptsPassed: 18,
    conceptCount: 18,
    moduleCount: 6,
    openedAgo: 3 * DAY,
    subCourses: []
  },
  {
    title: 'Linear algebra for graphics',
    icon: 'sigma',
    color: '#c9824a',
    status: 'ready',
    conceptsPassed: 4,
    conceptCount: 26,
    moduleCount: 8,
    openedAgo: 6 * DAY,
    subCourses: [
      { title: 'Quaternions without the fear', icon: 'atom', conceptsPassed: 0, conceptCount: 5, openedAgo: 6 * DAY }
    ]
  },
  {
    title: 'Reading a TypeScript compiler error',
    icon: 'code',
    color: '#4f86c6',
    status: 'ready',
    conceptsPassed: 9,
    conceptCount: 12,
    moduleCount: 4,
    openedAgo: 12 * DAY,
    subCourses: []
  },
  {
    title: 'How a load balancer picks a server',
    icon: 'server',
    color: '#7d8a3f',
    status: 'failed',
    reason: 'Research stopped early',
    moduleCount: 0,
    openedAgo: 19 * DAY,
    subCourses: []
  },
  {
    title: 'Garbage collection in V8',
    icon: 'atom',
    color: '#c46f7a',
    status: 'ready',
    conceptsPassed: 0,
    conceptCount: 15,
    moduleCount: 5,
    openedAgo: 41 * DAY,
    subCourses: []
  }
];

const MOCK_CHATS = [
  { title: 'Why is my query re-running?', icon: 'messageSquare' },
  { title: 'Explain backpressure', icon: 'messageSquare' },
  { title: 'Ideas for a weekend project', icon: 'messageSquare' }
];
