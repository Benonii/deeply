import { useCallback, useEffect, useState } from 'react';

import { renameRetiredProgress } from '../../convex/lib/courseConversion';

export type Progress = {
  done: Record<string, boolean>;
  challenges: Record<string, boolean>;
};

const KEY = 'convex-academy-progress-v1';
const listeners = new Set<(progress: Progress) => void>();
const courseRenames = new Map<string, string>();

function migrate(progress: Progress): Progress {
  const addNamespace = (record: Record<string, boolean>) =>
    Object.fromEntries(
      Object.entries(record).map(([key, progressEntry]) => [key.includes(':') ? key : `convex:${key}`, progressEntry])
    );
  const rename = (record: Record<string, boolean>) =>
    [...courseRenames].reduce(
      (renamed, [retiredCourseId, learnerCourseId]) => renameRetiredProgress(renamed, retiredCourseId, learnerCourseId),
      addNamespace(record)
    );
  return { done: rename(progress.done ?? {}), challenges: rename(progress.challenges ?? {}) };
}

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate({ done: {}, challenges: {}, ...JSON.parse(raw) });
  } catch {}
  return { done: {}, challenges: {} };
}
let state: Progress = load();

export function setProgress(next: Progress) {
  state = migrate(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  listeners.forEach((listener) => listener(state));
}
export function forgetCourseProgress(courseIds: string[]) {
  if (courseIds.length === 0) return;
  const isKept = (key: string) => !courseIds.some((courseId) => key.startsWith(`${courseId}:`));
  const keep = (record: Record<string, boolean>) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => isKept(key)));
  setProgress({ done: keep(state.done), challenges: keep(state.challenges) });
}

export function renameProgressCourse(retiredCourseId: string, learnerCourseId: string) {
  courseRenames.set(retiredCourseId, learnerCourseId);
  setProgress(state);
}

export function getProgress() {
  return state;
}

let currentNamespace = 'convex';
export function setProgressNamespace(namespace: string) {
  currentNamespace = namespace;
}

function scoped(record: Record<string, boolean>, namespace: string) {
  const prefix = `${namespace}:`;
  return Object.fromEntries(
    Object.entries(record)
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, progressEntry]) => [key.slice(prefix.length), progressEntry])
  );
}

export function useProgress(namespace?: string) {
  const activeNamespace = namespace ?? currentNamespace;
  const [snapshot, setSnapshot] = useState(state);
  useEffect(() => {
    listeners.add(setSnapshot);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);
  const markModule = useCallback(
    (id: string, isDone = true) =>
      setProgress({ ...state, done: { ...state.done, [`${activeNamespace}:${id}`]: isDone } }),
    [activeNamespace]
  );
  const solve = useCallback(
    (id: string, isSolved = true) =>
      setProgress({ ...state, challenges: { ...state.challenges, [`${activeNamespace}:${id}`]: isSolved } }),
    [activeNamespace]
  );
  const reset = useCallback(() => {
    const keep = (record: Record<string, boolean>) =>
      Object.fromEntries(Object.entries(record).filter(([key]) => !key.startsWith(`${activeNamespace}:`)));
    setProgress({ done: keep(state.done), challenges: keep(state.challenges) });
  }, [activeNamespace]);
  const progress = {
    done: scoped(snapshot.done, activeNamespace),
    challenges: scoped(snapshot.challenges, activeNamespace)
  };
  return { progress, markModule, solve, reset, all: snapshot };
}
