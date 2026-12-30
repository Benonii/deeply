import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { SUB_COURSE_LINE_PART_TYPE } from '../../../convex/lib/chatParts';
import { stripCitationMarkers } from '../../chat/citationMarkers';
import { trimPartialMarkdown } from '../../engine/partialMarkdown';
import { Markdown } from '../components/Markdown';
import { SourceList } from './SourceList';
import { SubCourseLine } from './SubCourseLine';
import { isToolPart, ToolPartView } from './ToolPartView';

import type { SubCourseLineData } from '../../../convex/lib/types';
import type { MessagePart, ShownMessage } from '../types';

interface AssistantMessageProps {
  message: ShownMessage;
}

const PartView = ({ part }: { part: MessagePart }) => {
  if (part.type === 'text') {
    const text = stripCitationMarkers(String(part.text ?? ''));
    return <Markdown text={part.state === 'streaming' ? trimPartialMarkdown(text) : text} />;
  }
  if (part.type === SUB_COURSE_LINE_PART_TYPE) return <SubCourseLine line={part.data as SubCourseLineData} />;
  return isToolPart(part) ? <ToolPartView part={part} /> : null;
};

export const AssistantMessage = memo(({ message }: AssistantMessageProps) => (
  <View style={styles.reply}>
    {message.parts.map((part, index) => (
      <PartView key={isToolPart(part) ? part.toolCallId : index} part={part} />
    ))}
    <SourceList parts={message.parts} />
  </View>
));

const styles = StyleSheet.create({ reply: { gap: 14 } });
