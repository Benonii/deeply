import { StyleSheet, View } from 'react-native';

import { listCodeVersions, normalizeLanguage } from '../../../convex/lib/codeVersions';
import { chooseCodeLanguage, useChosenCodeLanguage } from '../../engine/codeLanguage';
import { useCodeViews } from '../../engine/codeViewHooks';
import { CODE_VIEW_LABELS } from '../../engine/codeViews';
import { useLesson } from '../../engine/lesson';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { CodeText } from '../components/CodeText';
import { RichText } from '../components/RichText';
import { SegmentPicker } from '../components/SegmentPicker';
import { CARD_RADIUS } from '../sizes';
import { CodeSteps } from './CodeSteps';

import type { CodeBlockData } from '../../types';

const NATIVE_VIEWS = [
  { key: 'logic', label: CODE_VIEW_LABELS.logic },
  { key: 'code', label: CODE_VIEW_LABELS.code }
] as const;

interface CodeSampleProps {
  block: CodeBlockData;
}

export const CodeSample = ({ block }: CodeSampleProps) => {
  const colors = useColors();
  const { courseId } = useLesson();
  const { view, chooseView } = useCodeViews(courseId, block.logic);
  const chosenLanguage = useChosenCodeLanguage();
  const versions = listCodeVersions(block);
  const shown = versions.find((version) => normalizeLanguage(version.lang) === chosenLanguage) ?? versions[0];
  const code = shown.code.replace(/^\n/, '').trimEnd();
  const showsSteps = block.logic !== undefined && view !== 'code';
  return (
    <View style={[styles.frame, { borderColor: colors.line }]}>
      <View style={[styles.head, { borderBottomColor: colors.line }]}>
        <AppText size="small" weight="medium">
          {block.title ?? shown.lang}
        </AppText>
        {block.logic && (
          <SegmentPicker options={[...NATIVE_VIEWS]} chosen={showsSteps ? 'logic' : 'code'} onChoose={chooseView} />
        )}
        {versions.length > 1 && !showsSteps && (
          <SegmentPicker
            options={versions.map((version) => ({ key: normalizeLanguage(version.lang), label: version.lang }))}
            chosen={normalizeLanguage(shown.lang)}
            onChoose={chooseCodeLanguage}
          />
        )}
      </View>
      {showsSteps && block.logic ? <CodeSteps logic={block.logic} /> : <CodeText code={code} language={shown.lang} />}
      {shown.expectedOutput !== undefined && !showsSteps && (
        <View style={[styles.output, { borderTopColor: colors.line }]}>
          <AppText size="tiny" weight="medium" color={colors.muted}>
            Prints
          </AppText>
          <AppText size="small" weight="code" color={colors.inkSoft}>
            {shown.expectedOutput.trimEnd()}
          </AppText>
        </View>
      )}
      {block.note !== undefined && (
        <View style={[styles.output, { borderTopColor: colors.line }]}>
          <RichText text={block.note} size="small" color={colors.muted} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', borderWidth: 1, borderRadius: CARD_RADIUS },
  head: { gap: 10, padding: 14, borderBottomWidth: 1 },
  output: { gap: 4, padding: 14, borderTopWidth: 1 }
});
