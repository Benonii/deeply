import { useMemo } from "react";
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Suggestions,
} from "@assistant-ui/react";

import { ChatHome } from "../chat/ChatHome";
import { useChatRows } from "../chat/chatHooks";
import { useChatListRuntime } from "../chat/chatRuntime";
import { CHAT_SUGGESTIONS } from "../chat/layout";
import { PaneControlContext } from "../chat/paneControl";
import { formatPaneModuleParam } from "../chat/paneParams";

import type { PaneSectionRequest } from "../types";

interface ChatDrawerThreadProps {
  chatId: string;
  onOpenModule: (moduleParam: string | undefined) => void;
}

const keepChatId = () => {};

export const ChatDrawerThread = ({
  chatId,
  onOpenModule,
}: ChatDrawerThreadProps) => {
  const runtime = useChatListRuntime(chatId, keepChatId);
  const config = useMemo(
    () => AuiConfig({ suggestions: Suggestions(CHAT_SUGGESTIONS) }),
    [],
  );
  const { rowsByID } = useChatRows();
  const activeRow = rowsByID.get(chatId);
  const paneControl = useMemo(
    () => ({
      activeRow,
      openPane: (moduleParam?: string) => onOpenModule(moduleParam),
      openSection: ({ moduleNumber }: PaneSectionRequest) =>
        onOpenModule(formatPaneModuleParam(moduleNumber - 1)),
    }),
    [activeRow, onOpenModule],
  );
  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <PaneControlContext.Provider value={paneControl}>
        <div className="xchat-body">
          <ChatHome />
        </div>
      </PaneControlContext.Provider>
    </AssistantRuntimeProvider>
  );
};
