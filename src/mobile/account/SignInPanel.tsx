import { StyleSheet, View } from 'react-native';

import { FREE_COURSES_TEXT } from '../../../convex/lib/pricing';
import { formatCheckCode } from '../../lib/desktopPairing';
import { CardNote } from '../chat/cards/CardNote';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { readConnectAddress, useBrowserSignIn } from '../signInHooks';

interface WaitingCardProps {
  pairingCode: string;
  browserProblem: string | null;
  onOpenBrowser: () => void;
  onCancel: () => void;
}

const WaitingCard = ({ pairingCode, browserProblem, onOpenBrowser, onCancel }: WaitingCardProps) => {
  const colors = useColors();
  return (
    <Card>
      <AppText weight="medium">Finish signing in in your browser</AppText>
      <AppText color={colors.inkSoft}>Check that it shows this code, then sign in there and come back here.</AppText>
      <AppText selectable size="heading" weight="code">
        {formatCheckCode(pairingCode)}
      </AppText>
      {!!browserProblem && (
        <>
          <CardNote isProblem text={browserProblem} />
          <AppText selectable size="small" color={colors.muted}>
            {readConnectAddress(pairingCode)}
          </AppText>
        </>
      )}
      <AppButton label="Open the browser again" onPress={onOpenBrowser} />
      <AppButton label="Cancel" onPress={onCancel} />
    </Card>
  );
};

export const SignInPanel = () => {
  const colors = useColors();
  const { phase, browserProblem, start, cancel, openBrowser } = useBrowserSignIn();
  if (phase.kind === 'waiting')
    return (
      <WaitingCard
        pairingCode={phase.pairingCode}
        browserProblem={browserProblem}
        onOpenBrowser={() => openBrowser(phase.pairingCode)}
        onCancel={cancel}
      />
    );
  const isFinishing = phase.kind === 'finishing';
  return (
    <View style={styles.panel}>
      <AppText accessibilityRole="header" size="heading" weight="strong">
        Sign in to Deeply
      </AppText>
      <AppText color={colors.inkSoft}>
        Your chats, courses and progress follow you here. New accounts get {FREE_COURSES_TEXT}.
      </AppText>
      {phase.kind === 'problem' && <CardNote isProblem text={phase.message} />}
      <AppButton isPrimary label={isFinishing ? 'Signing in' : 'Sign in'} isDisabled={isFinishing} onPress={start} />
      <CardNote text="Your browser opens for this, with Google or GitHub." />
    </View>
  );
};

const styles = StyleSheet.create({ panel: { gap: 12 } });
