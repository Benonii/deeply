import { ColorSchemeChoices } from '../account/ColorSchemeChoices';
import { openSignIn } from '../account';
import { closeSettings } from './settingsStore';
import { ConnectSettings } from './ConnectSettings';
import { PlanSettings } from './PlanSettings';
import { ProfileSettings } from './ProfileSettings';
import { UsageSettings } from './UsageSettings';

import type { AccountProfile } from '../types';
import type { SettingsSection } from './settingsSections';

interface SettingsPaneProps {
  section: SettingsSection;
  profile: AccountProfile | null | undefined;
}

export const SettingsPane = ({ section, profile }: SettingsPaneProps) => {
  if (section === 'appearance') return <AppearanceSettings />;
  if (profile === undefined) return <SettingsSkeleton />;
  if (profile === null) return <SignInPrompt />;
  if (section === 'profile') return <ProfileSettings profile={profile} />;
  if (section === 'usage') return <UsageSettings />;
  if (section === 'plan') return <PlanSettings />;
  return <ConnectSettings />;
};

const AppearanceSettings = () => (
  <section className="settings-section">
    <h3 className="settings-heading">Appearance</h3>
    <div className="settings-row">
      <div className="settings-row-text">
        <p className="settings-row-title">Color scheme</p>
        <p className="settings-row-detail">System follows your device.</p>
      </div>
      <ColorSchemeChoices />
    </div>
  </section>
);

function openSignInOverPage() {
  closeSettings();
  openSignIn();
}

const SignInPrompt = () => (
  <section className="settings-section">
    <h3 className="settings-heading">Sign in to see this</h3>
    <p className="settings-row-detail">
      Sign in to keep your progress across devices, see your usage and connect Claude.
    </p>
    <button className="acc-primary settings-sign-in" type="button" onClick={openSignInOverPage}>
      <span>Sign in</span>
    </button>
  </section>
);

export const SettingsSkeleton = () => (
  <section className="settings-section" aria-busy="true">
    <span className="skel settings-skeleton is-heading" />
    <span className="skel settings-skeleton" />
    <span className="skel settings-skeleton" />
    <span className="skel settings-skeleton is-short" />
  </section>
);
