const HOURS_ROUNDING = 10;

const MINUTES_PER_HOUR = 60;

export function formatCourseLength(totalMinutes: number): string {
  if (totalMinutes < MINUTES_PER_HOUR) return `${totalMinutes} min`;
  const hours = Math.round((totalMinutes / MINUTES_PER_HOUR) * HOURS_ROUNDING) / HOURS_ROUNDING;
  return `about ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}
