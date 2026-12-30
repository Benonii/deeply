import { useColors } from '../../colors';
import { AppText } from '../../components/AppText';

interface CardNoteProps {
  text: string;
  isProblem?: boolean;
}

export const CardNote = ({ text, isProblem = false }: CardNoteProps) => {
  const colors = useColors();
  return (
    <AppText
      size="small"
      color={isProblem ? colors.wrong : colors.muted}
      accessibilityRole={isProblem ? 'alert' : undefined}
    >
      {text}
    </AppText>
  );
};
