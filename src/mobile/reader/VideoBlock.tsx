import { Play } from 'lucide-react-native';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { buildThumbnailURL, formatClock } from '../../engine/youtube';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { CARD_RADIUS, TOUCH_SIZE } from '../sizes';

import type { VideoBlockData } from '../../types';

interface VideoBlockProps {
  block: VideoBlockData;
}

export const VideoBlock = ({ block }: VideoBlockProps) => {
  const colors = useColors();
  const openVideo = () => {
    Linking.openURL(`https://www.youtube.com/watch?v=${block.youtubeId}`).catch(() => {});
  };
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Watch ${block.title}`}
      onPress={openVideo}
      style={[styles.frame, { borderColor: colors.line }]}
    >
      <View>
        <Image source={{ uri: buildThumbnailURL(block.youtubeId) }} style={styles.picture} />
        <View style={styles.playSpot}>
          <View style={[styles.play, { backgroundColor: colors.ground }]}>
            <Play size={20} color={colors.ink} fill={colors.ink} />
          </View>
        </View>
      </View>
      <View style={styles.words}>
        <AppText weight="medium">{block.title}</AppText>
        <AppText size="small" color={colors.muted}>
          {block.channel}. The first {formatClock(block.endSec)} covers this.
        </AppText>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', borderWidth: 1, borderRadius: CARD_RADIUS },
  picture: { width: '100%', aspectRatio: 16 / 9 },
  playSpot: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  play: {
    width: TOUCH_SIZE + 8,
    height: TOUCH_SIZE + 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: TOUCH_SIZE
  },
  words: { gap: 2, padding: 14 }
});
