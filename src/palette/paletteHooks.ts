import { BookOpen, FileSearch, Keyboard, Library, MessageSquare, MessageSquarePlus } from 'lucide-react';
import { ArrowLeft, ArrowRight, GraduationCap, Moon, PanelLeft, PanelRight, PlayCircle } from 'lucide-react';
import { Settings, SquarePen, Sun } from 'lucide-react';
import { navigateTo } from '@farm.js/core/client';

import { NEW_CHAT_TITLE } from '../../convex/lib/chats';
import { useChatRows } from '../chat/chatHooks';
import { readCourseIcon } from '../chat/courseIcons';
import { readHitKey } from '../courses/courseList';
import { useCourseHits } from '../courses/useCourseHits';
import { saveColorSchemeChoice, useColorScheme } from '../engine/colorScheme';
import { readChatPath } from '../lib/routes';
import { listAvailableShortcuts, runShortcut } from '../lib/shortcutHooks';
import { searchPaletteGroups } from './paletteSearch';

import type { LucideIcon } from 'lucide-react';
import type { ChatListRow } from '../../convex/lib/types';
import type { PaletteCourse, PaletteGroup, PaletteEntry, ShortcutID } from '../types';

const RECENT_CHAT_LIMIT = 5;

const NEXT_MODULE_LIMIT = 3;

const SHORTCUT_ICONS: Record<ShortcutID, LucideIcon> = {
  'new-chat': SquarePen,
  'open-palette': FileSearch,
  'toggle-sidebar': PanelLeft,
  'show-shortcuts': Keyboard,
  'toggle-chat': PanelRight,
  'next-module': ArrowRight,
  'previous-module': ArrowLeft,
  'toggle-course': GraduationCap,
  'toggle-resources': PlayCircle
};

const SHORTCUT_KEYWORDS: Partial<Record<ShortcutID, string>> = {
  'new-chat': 'start ask course',
  'toggle-sidebar': 'panel',
  'show-shortcuts': 'keyboard keys help',
  'toggle-chat': 'side panel message',
  'toggle-course': 'lesson read',
  'toggle-resources': 'links watch read'
};

function listActionEntries(isDark: boolean, hasCourse: boolean): PaletteEntry[] {
  const shortcutEntries = listAvailableShortcuts()
    .filter(({ id }) => id !== 'open-palette' && (hasCourse || id !== 'toggle-chat'))
    .map(({ id, label }) => ({
      id,
      title: id === 'show-shortcuts' ? 'Keyboard shortcuts' : label,
      Icon: SHORTCUT_ICONS[id],
      keywords: SHORTCUT_KEYWORDS[id],
      shortcutID: id,
      run: () => runShortcut(id)
    }));
  return [
    ...shortcutEntries,
    { id: 'courses', title: 'All courses', Icon: Library, keywords: 'library list', run: () => navigateTo('/courses') },
    {
      id: 'color-scheme',
      title: isDark ? 'Switch to light mode' : 'Switch to dark mode',
      Icon: isDark ? Sun : Moon,
      keywords: 'theme appearance color',
      run: () => saveColorSchemeChoice(isDark ? 'light' : 'dark')
    },
    {
      id: 'settings',
      title: 'Settings',
      Icon: Settings,
      keywords: 'account profile credits plan',
      run: () => navigateTo('/account')
    }
  ];
}

function toChatEntry(row: ChatListRow): PaletteEntry {
  return {
    id: `chat-${row.id}`,
    title: row.title || NEW_CHAT_TITLE,
    Icon: (row.course && readCourseIcon(row.title)) || MessageSquare,
    run: () => navigateTo(readChatPath(String(row.id)))
  };
}

function listChatEntries(rows: ChatListRow[], openChatID: string | undefined): PaletteEntry[] {
  return rows
    .filter((row) => String(row.id) !== openChatID)
    .sort((first, second) => second.updatedAt - first.updatedAt)
    .map(toChatEntry);
}

function listModuleEntries({ modules, onOpenModule }: PaletteCourse): PaletteEntry[] {
  return modules.map((courseModule, index) => ({
    id: `module-${courseModule.id}`,
    title: courseModule.title,
    detail: `Module ${index + 1}`,
    Icon: BookOpen,
    run: () => onOpenModule(index)
  }));
}

interface PaletteQuery {
  searchText: string;
  course: PaletteCourse | null;
  openChatID: string | undefined;
  onAsk: (question: string) => void;
}

export function usePaletteGroups({ searchText, course, openChatID, onAsk }: PaletteQuery) {
  const { rows } = useChatRows();
  const isDark = useColorScheme() === 'dark';
  const courseHits = useCourseHits(searchText);
  const moduleEntries = course ? listModuleEntries(course) : [];
  const chatEntries = listChatEntries(rows ?? [], openChatID);
  const actionEntries = listActionEntries(isDark, course !== null);
  const question = searchText.trim();
  if (question === '') {
    const nextIndex = (course?.moduleIndex ?? -1) + 1;
    const groups: PaletteGroup[] = [
      { title: 'Next in this course', entries: moduleEntries.slice(nextIndex, nextIndex + NEXT_MODULE_LIMIT) },
      { title: 'Recent chats', entries: chatEntries.slice(0, RECENT_CHAT_LIMIT) },
      { title: 'Actions', entries: actionEntries }
    ];
    return { groups: groups.filter(({ entries }) => entries.length > 0), searchStatus: courseHits.status };
  }
  const foundGroups = searchPaletteGroups(
    [
      { title: 'This course', entries: moduleEntries },
      { title: 'Chats', entries: chatEntries },
      { title: 'Actions', entries: actionEntries }
    ],
    question
  );
  const askGroup: PaletteGroup = {
    title: 'Ask Deeply',
    entries: [{ id: 'ask', title: question, detail: 'New chat', Icon: MessageSquarePlus, run: () => onAsk(question) }]
  };
  const hitEntries: PaletteEntry[] = courseHits.hits.map((hit) => ({
    id: readHitKey(hit),
    title: hit.title,
    detail: hit.moduleNumber === undefined ? hit.courseTitle : `Module ${hit.moduleNumber}, ${hit.courseTitle}`,
    Icon: FileSearch,
    run: () => navigateTo(hit.link)
  }));
  const hitGroups = hitEntries.length > 0 ? [{ title: 'Inside your courses', entries: hitEntries }] : [];
  return { groups: [...foundGroups, askGroup, ...hitGroups], searchStatus: courseHits.status };
}
