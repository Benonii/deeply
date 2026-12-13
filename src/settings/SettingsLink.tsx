import { isSettingsDialogMounted, openSettings } from './settingsStore';
import { SETTINGS_PAGE_PATH } from './settingsSections';

import type { ReactNode } from 'react';
import type { SettingsSection } from './settingsSections';

interface SettingsLinkProps {
  section: SettingsSection;
  className?: string;
  children: ReactNode;
  onOpen?: () => void;
}

export const SettingsLink = ({ section, className, children, onOpen }: SettingsLinkProps) => (
  <a
    className={className}
    href={`${SETTINGS_PAGE_PATH}?settings=${section}`}
    onClick={(clickEvent) => {
      const isPlainClick =
        !clickEvent.metaKey && !clickEvent.ctrlKey && !clickEvent.shiftKey && clickEvent.button === 0;
      if (!isPlainClick || !isSettingsDialogMounted()) return;
      clickEvent.preventDefault();
      onOpen?.();
      openSettings(section);
    }}
  >
    {children}
  </a>
);
