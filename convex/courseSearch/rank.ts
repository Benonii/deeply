const RANK_OFFSET = 60;

export function fuseRankings<Key>(rankings: Key[][], limit: number): Key[] {
  const scores = new Map<Key, number>();
  for (const ranking of rankings)
    ranking.forEach((key, position) => {
      scores.set(key, (scores.get(key) ?? 0) + 1 / (RANK_OFFSET + position + 1));
    });
  return [...scores.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, limit)
    .map(([key]) => key);
}
