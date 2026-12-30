import { useColors } from '../../colors';
import { AppText } from '../../components/AppText';

interface CardKickerProps {
  text: string;
}

export const CardKicker = ({ text }: CardKickerProps) => {
  const colors = useColors();
  return (
    <AppText size="small" weight="medium" color={colors.muted}>
      {text}
    </AppText>
  );
};
