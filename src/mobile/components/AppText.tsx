import { Text } from 'react-native';

import { useColors } from '../colors';
import { FONTS, LINE_HEIGHT_SHARE, TEXT_SIZES } from '../sizes';

import type { TextProps } from 'react-native';

interface AppTextProps extends TextProps {
  size?: keyof typeof TEXT_SIZES;
  weight?: keyof typeof FONTS;
  color?: string;
}

export const AppText = ({ size = 'body', weight = 'regular', color, style, ...textProps }: AppTextProps) => {
  const colors = useColors();
  const fontSize = TEXT_SIZES[size];
  const textStyle = {
    color: color ?? colors.ink,
    fontFamily: FONTS[weight],
    fontSize,
    lineHeight: Math.round(fontSize * LINE_HEIGHT_SHARE)
  };
  return <Text {...textProps} style={[textStyle, style]} />;
};
