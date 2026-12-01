import { useEffect, useRef } from 'react';

import { setPaneReading } from './turnStore';

import type { RefObject } from 'react';
import type { ShellCourse } from '../platform/model';
import type { PaneSectionTarget } from '../types';

const READING_LINE_OFFSET = 140;

const TARGET_BLOCK_CLASS = 'is-edit-target';

function readOpenSectionId(container: HTMLElement): string {
  const top = container.getBoundingClientRect().top + READING_LINE_OFFSET;
  const sections = [...container.querySelectorAll<HTMLElement>('section.section[id]')];
  const passed = sections.filter((section) => section.getBoundingClientRect().top <= top);
  return (passed.at(-1) ?? sections[0])?.id ?? '';
}

export function readReadingLabel(course: ShellCourse, moduleId: string, sectionId: string): string {
  const courseModule = course.modules.find((candidate) => candidate.id === moduleId);
  const section = courseModule?.pack?.sections.find((candidate) => candidate.id === sectionId);
  const place = `Module ${courseModule?.n ?? ''}`;
  return section ? `${place}, “${section.title}”` : place;
}

export function useReadingPosition(
  scrollReference: RefObject<HTMLElement | null>,
  chatId: string | null,
  course: ShellCourse,
  moduleId: string | null
) {
  useEffect(() => {
    const container = scrollReference.current;
    if (!container || !chatId || !moduleId) return;
    let frame = 0;
    const record = () => {
      frame = 0;
      const sectionId = readOpenSectionId(container);
      setPaneReading({
        chatId,
        position: { courseId: course.id, moduleId, sectionId },
        label: readReadingLabel(course, moduleId, sectionId)
      });
    };
    const schedule = () => {
      if (frame === 0) frame = requestAnimationFrame(record);
    };
    record();
    container.addEventListener('scroll', schedule, { passive: true });
    return () => {
      container.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [scrollReference, chatId, course, moduleId]);
}

function findTargetBlock(section: HTMLElement, blockIndex: number | null): HTMLElement | null {
  if (blockIndex === null) return null;
  const wrapper = section.querySelector(`:scope > [data-block-index="${blockIndex}"]`);
  return wrapper?.firstElementChild instanceof HTMLElement ? wrapper.firstElementChild : null;
}

function flashBlock(block: HTMLElement) {
  block.classList.add(TARGET_BLOCK_CLASS);
  block.addEventListener('animationend', () => block.classList.remove(TARGET_BLOCK_CLASS), { once: true });
}

export function useSectionTarget(
  scrollReference: RefObject<HTMLElement | null>,
  moduleId: string,
  target: PaneSectionTarget | null,
  onShown: () => void
) {
  const shownReference = useRef(onShown);
  shownReference.current = onShown;
  useEffect(() => {
    if (!target || target.moduleId !== moduleId) return;
    const frame = requestAnimationFrame(() => {
      const section = scrollReference.current?.querySelector<HTMLElement>(`#${CSS.escape(target.sectionId)}`);
      const block = section ? findTargetBlock(section, target.blockIndex) : null;
      (block ?? section)?.scrollIntoView({ block: block ? 'center' : 'start' });
      if (block) flashBlock(block);
      shownReference.current();
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollReference, moduleId, target]);
}
