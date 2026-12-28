import { Ellipsis } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { readChatRowProgress } from '../../chat/chatRows';
import { arrangeChatTree } from '../../chat/chatTree';
import { formatUpdatedTime } from '../../courses/courseList';
import { readChatPath } from '../../lib/routes';
import { CourseMark } from '../components/CourseMark';
import { IconButton } from '../components/IconButton';
import { ListRow } from '../components/ListRow';
import { PageNotice } from '../components/PageNotice';
import { SignedOutNotice } from '../components/SignedOutNotice';
import { SkeletonList } from '../components/Skeleton';
import { TabTitle } from '../components/TabTitle';
import { useChatRows } from '../courseHooks';
import { useSessionStatus } from '../session';
import { PAGE_PADDING } from '../sizes';
import { ChatActions } from './ChatActions';

import type { ChatListRow } from '../../../convex/lib/types';

function readRowDetail(row: ChatListRow): string {
  const time = formatUpdatedTime(row.updatedAt, Date.now());
  if (!row.course) return time;
  const { label, detail } = readChatRowProgress(row.course);
  return [label, detail, time].filter((part) => part !== '').join(', ');
}

export const ChatsScreen = () => {
  const navigate = useNavigate();
  const status = useSessionStatus();
  const { rows, rowsByID, subCoursesByParent } = useChatRows();
  const [chosenChatId, setChosenChatId] = useState<string | null>(null);
  const shownRows = useMemo(() => arrangeChatTree(rows ?? []), [rows]);
  const chosenRow = chosenChatId === null ? undefined : rowsByID.get(chosenChatId);
  if (status === 'signedOut')
    return <SignedOutNotice title="Your chats live here" message="Sign in to see them on this phone." />;
  if (status === 'loading' || rows === undefined)
    return (
      <>
        <TabTitle title="Chats" />
        <View style={styles.loading}>
          <SkeletonList rowCount={7} rowHeight={48} />
        </View>
      </>
    );
  return (
    <>
      <FlatList
        data={shownRows}
        keyExtractor={(row) => String(row.id)}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<TabTitle title="Chats" />}
        ListEmptyComponent={<PageNotice title="No chats yet" message="Ask something on the home page." />}
        renderItem={({ item: row }) => {
          const chatId = String(row.id);
          const isSubCourse = row.parentChatId ? rowsByID.has(String(row.parentChatId)) : false;
          return (
            <ListRow
              title={row.title}
              detail={readRowDetail(row)}
              mark={<CourseMark row={row} isSubCourse={isSubCourse} />}
              isIndented={isSubCourse}
              onPress={() => navigate(readChatPath(chatId))}
              onLongPress={() => setChosenChatId(chatId)}
            >
              <IconButton label={`Options for ${row.title}`} icon={Ellipsis} onPress={() => setChosenChatId(chatId)} />
            </ListRow>
          );
        }}
      />
      {chosenRow && (
        <ChatActions
          key={chosenChatId}
          row={chosenRow}
          subCourseCount={subCoursesByParent.get(String(chosenRow.id))?.length ?? 0}
          onClose={() => setChosenChatId(null)}
        />
      )}
    </>
  );
};

const styles = StyleSheet.create({ loading: { padding: PAGE_PADDING } });
