import { useAui } from '@assistant-ui/react';

import { CommandPalette } from '../palette/CommandPalette';
import { useActiveChatId } from './chatHooks';
import { useAskInNewChat } from './newChatHooks';
import { usePaneControl } from './paneControl';
import { usePaneCourse, usePaneModuleParameter } from './paneHooks';
import { formatPaneModuleParameter, isCourseReady, resolvePaneModuleIndex } from './paneParams';

import type { ChatPage } from '../types';

interface ChatPaletteProps {
  routeChatId: string | undefined;
  page?: ChatPage;
}

export const ChatPalette = ({ routeChatId, page }: ChatPaletteProps) => {
  const aui = useAui();
  const activeChatId = useActiveChatId();
  const { activeRow, openPane } = usePaneControl();
  const course = usePaneCourse(isCourseReady(activeRow) ? activeRow : undefined);
  const { moduleParameter } = usePaneModuleParameter(routeChatId);
  const isNewChatShown = !page && routeChatId === undefined && activeChatId === undefined;
  const askHere = (question: string) =>
    aui.thread().append({ role: 'user', content: [{ type: 'text', text: question }] });
  const ask = useAskInNewChat(isNewChatShown ? askHere : undefined);
  return (
    <CommandPalette
      course={
        course
          ? {
              modules: course.modules,
              moduleIndex: moduleParameter === null ? null : resolvePaneModuleIndex(course.modules, moduleParameter),
              onOpenModule: (index) => openPane(formatPaneModuleParameter(index))
            }
          : null
      }
      openChatID={routeChatId}
      onAsk={ask}
    />
  );
};
