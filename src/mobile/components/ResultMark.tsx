import { Check, X } from 'lucide-react-native';

import { useColors } from '../colors';
import { ICON_SIZE } from '../sizes';

interface ResultMarkProps {
  isRight: boolean;
}

export const ResultMark = ({ isRight }: ResultMarkProps) => {
  const colors = useColors();
  const Mark = isRight ? Check : X;
  return (
    <Mark
      size={ICON_SIZE}
      color={isRight ? colors.right : colors.wrong}
      strokeWidth={2.2}
      accessibilityLabel={isRight ? 'Right' : 'Wrong'}
    />
  );
};
