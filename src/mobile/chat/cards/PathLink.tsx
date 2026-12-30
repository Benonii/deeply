import { useNavigate } from '@farm.js/native';

import { useColors } from '../../colors';
import { AppText } from '../../components/AppText';

interface PathLinkProps {
  path: string;
  label: string;
}

export const PathLink = ({ path, label }: PathLinkProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  return (
    <AppText accessibilityRole="link" size="small" color={colors.accentInk} onPress={() => navigate(path)}>
      {label}
    </AppText>
  );
};
