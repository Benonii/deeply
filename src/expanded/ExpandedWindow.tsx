import { useCallback, useState } from 'react';
import { navigateTo } from '@farm.js/core/client';
import { usePathname } from '@farm.js/core/navigation';

import { PHONE_MEDIA_QUERY, TABLET_MEDIA_QUERY } from '../chat/layout';
import { useParentCourseLinks } from '../platform/generatedCourseHooks';
import { readAdjacentModuleIndex, resolvePaneModuleIndex } from '../chat/paneParams';
import { ShortcutTips } from '../components/ShortcutTips';
import { ShortcutsHelp } from '../components/ShortcutsHelp';
import { useAskInNewChat } from '../chat/newChatHooks';
import { CodeDrawer } from '../engine/CodeDrawer';
import { Toaster } from '../engine/kit';
import { LearningHostContext } from '../engine/learningHost';
import { LessonContext, useLessonState } from '../engine/lesson';
import { setProgressNamespace } from '../engine/progress';
import { DEEPLY_BRAND } from '../engine/theme';
import { useMediaQuery } from '../lib/hooks';
import { useShortcuts } from '../lib/shortcutHooks';
import { deviceId } from '../platform/browserLearner';
import { CommandPalette } from '../palette/CommandPalette';
import { Themed } from '../platform/Themed';
import { ChatDrawer } from './ChatDrawer';
import { ChatDrawerTab } from './ChatDrawerTab';
import { ExpandedHeader } from './ExpandedHeader';
import { ExpandedModuleList } from './ExpandedModuleList';
import { ExpandedReader } from './ExpandedReader';
import { useBackToChatLink, useChatDrawerParameter } from './expandedHooks';
import { useExpandedLearningHost } from './expandedLearning';
import { openExpandedPath, switchCourseLinksInPlace } from './expandedNavigation';
import { isInsideCourse, readSectionFromPath, readSectionModuleIndex } from './expandedParams';
import '../chat/chat.css';
import '../chat/pane.css';
import './expanded.css';

import type { ShellCourse } from '../platform/model';
import type { ChatQuoteData } from '../../convex/lib/types';
import type { CourseSection, ExpandedChatLink } from '../types';

interface ExpandedWindowProps {
  course: ShellCourse;
  routeSection: CourseSection | undefined;
  chatLink: ExpandedChatLink;
}

function useExpandedLesson(course: ShellCourse, section: CourseSection | undefined) {
  const learnerDeviceID = deviceId();
  setProgressNamespace(course.id);
  const parentCourse = useParentCourseLinks(course.parentCourseId);
  return useLessonState({
    courseId: course.id,
    basePath: course.base,
    moduleId: section?.id ?? 'home',
    modules: course.modules,
    deviceId: learnerDeviceID,
    parentCourse
  });
}

function useShownSection(course: ShellCourse, routeSection: CourseSection | undefined) {
  const pathname = usePathname();
  return isInsideCourse(course.base, pathname) ? readSectionFromPath(course.base, pathname) : routeSection;
}

export const ExpandedWindow = ({ course, routeSection, chatLink }: ExpandedWindowProps) => {
  const section = useShownSection(course, routeSection);
  const isPhone = useMediaQuery(PHONE_MEDIA_QUERY);
  const isTablet = useMediaQuery(TABLET_MEDIA_QUERY);
  const isModal = isPhone || isTablet;
  const drawer = useChatDrawerParameter();
  const lesson = useExpandedLesson(course, section);
  const { chat, hasUnseen, threadVersion } = chatLink;
  const chatId = chat.kind === 'found' ? chat.chatId : null;
  const isChatOpen = drawer.isOpen && chatId !== null;
  const isModalOpen = isChatOpen && isModal;
  const moduleIndex = readSectionModuleIndex(
    course.modules.map((courseModule) => courseModule.id),
    section
  );
  const backLink = useBackToChatLink(chat, moduleIndex);
  const closeChat = useCallback(() => drawer.setIsOpen(false), [drawer.setIsOpen]);
  const openChat = useCallback(() => drawer.setIsOpen(true), [drawer.setIsOpen]);
  const [pendingQuote, setPendingQuote] = useState<ChatQuoteData | null>(null);
  const clearPendingQuote = useCallback(() => setPendingQuote(null), []);
  const host = useExpandedLearningHost({
    course,
    chat,
    moduleId: section?.kind === 'm' ? section.id : '',
    onOpenChat: openChat,
    onQuote: setPendingQuote
  });
  const openModuleAt = (index: number, shouldKeepChat: boolean) => {
    const courseModule = course.modules[index];
    if (courseModule) openExpandedPath(`${course.base}/m/${courseModule.id}`, shouldKeepChat);
  };
  const readModuleStep = (step: -1 | 1) => {
    const nextIndex = readAdjacentModuleIndex(course.modules.length, moduleIndex ?? -1, step);
    return nextIndex === null ? undefined : () => openModuleAt(nextIndex, isChatOpen);
  };
  useShortcuts({
    'new-chat': () => navigateTo('/'),
    'toggle-chat': chatId === null ? undefined : () => drawer.setIsOpen(!isChatOpen),
    'next-module': readModuleStep(1),
    'previous-module': readModuleStep(-1)
  });
  const askInNewChat = useAskInNewChat();
  const openModuleFromChat = (moduleParameter: string | undefined) => {
    if (moduleParameter === undefined) {
      if (isModal) closeChat();
      return;
    }
    openModuleAt(resolvePaneModuleIndex(course.modules, moduleParameter) ?? 0, !isModal);
  };
  return (
    <LessonContext.Provider value={lesson}>
      <Themed brand={DEEPLY_BRAND}>
        <div className={`xwin ${isChatOpen ? 'is-chat-open' : ''} ${isModal ? 'is-modal' : 'is-push'}`}>
          <div
            className="xwin-page"
            inert={isModalOpen}
            onClickCapture={(event) => switchCourseLinksInPlace(event, course.base, isChatOpen)}
          >
            <ExpandedHeader
              course={course}
              moduleIndex={moduleIndex}
              backLink={backLink}
              chat={chat}
              isChatOpen={isChatOpen}
              hasUnseen={hasUnseen}
              onToggleChat={() => drawer.setIsOpen(!isChatOpen)}
              onSelectModule={(index) => openModuleAt(index, isChatOpen)}
            />
            <div className="xwin-body">
              <ExpandedModuleList course={course} section={section} isChatOpen={isChatOpen} />
              <LearningHostContext.Provider value={host}>
                <ExpandedReader course={course} section={section} chatId={chatId} />
              </LearningHostContext.Provider>
            </div>
          </div>
          {isModalOpen && (
            <button className="xchat-scrim" type="button" aria-label="Close the chat" onClick={closeChat} />
          )}
          {chatId && (
            <ChatDrawer
              chatId={chatId}
              isOpen={isChatOpen}
              isModal={isModal}
              threadVersion={threadVersion}
              pendingQuote={pendingQuote}
              onQuoteTaken={clearPendingQuote}
              onClose={closeChat}
              onOpenModule={openModuleFromChat}
            />
          )}
          <ChatDrawerTab chat={chat} hasUnseen={hasUnseen} onOpen={openChat} />
        </div>
        <CodeDrawer />
        <ShortcutsHelp />
        <ShortcutTips />
        <CommandPalette
          course={{
            modules: course.modules,
            moduleIndex,
            onOpenModule: (index) => openModuleAt(index, isChatOpen)
          }}
          openChatID={undefined}
          onAsk={askInNewChat}
        />
        <Toaster />
      </Themed>
    </LessonContext.Provider>
  );
};
