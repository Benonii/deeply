import { ChevronLeft, LogOut, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

import { getAuthClient } from '../lib/authClient';
import { useSignedInProfile } from './settingsHooks';
import { SETTINGS_SECTION_GROUPS, SETTINGS_SECTION_ICONS, SETTINGS_SECTION_LABELS } from './settingsSections';
import {
  closeSettings,
  openSettings,
  registerSettingsDialog,
  showSettingsList,
  useSettingsState
} from './settingsStore';
import { SettingsPane } from './SettingsPane';
import './settings.css';

import type { KeyboardEvent } from 'react';
import type { SettingsSection } from './settingsSections';

const DEFAULT_SECTION: SettingsSection = 'profile';

export const SettingsDialog = () => {
  const { isOpen, section } = useSettingsState();
  useEffect(registerSettingsDialog, []);
  if (!isOpen) return null;
  return <OpenSettingsDialog section={section} />;
};

interface OpenSettingsDialogProps {
  section: SettingsSection | null;
}

const OpenSettingsDialog = ({ section }: OpenSettingsDialogProps) => {
  const dialogReference = useRef<HTMLDialogElement>(null);
  const frameReference = useRef<HTMLDivElement>(null);
  const titleID = useId();
  const profile = useSignedInProfile();
  const shownSection = section ?? DEFAULT_SECTION;

  useEffect(() => {
    dialogReference.current?.showModal();
    frameReference.current?.focus();
  }, []);

  const keepEscapeInside = (event: KeyboardEvent) => {
    if (event.key === 'Escape') event.stopPropagation();
  };

  const closeOnBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogReference.current) dialogReference.current?.close();
  };

  return (
    <dialog
      ref={dialogReference}
      className={`settings ${section ? 'is-section' : 'is-list'}`}
      aria-labelledby={titleID}
      onClose={closeSettings}
      onKeyDown={keepEscapeInside}
      onClick={closeOnBackdrop}
    >
      <div className="settings-frame" tabIndex={-1} ref={frameReference}>
        <header className="settings-head">
          <button
            className="settings-icon-button settings-back"
            type="button"
            aria-label="All settings"
            onClick={showSettingsList}
          >
            <ChevronLeft size={18} strokeWidth={1.75} aria-hidden />
          </button>
          <h2 className="settings-title" id={titleID}>
            <span className="settings-title-main">Settings</span>
            <span className="settings-title-section">{SETTINGS_SECTION_LABELS[shownSection]}</span>
          </h2>
          <button
            className="settings-icon-button"
            type="button"
            aria-label="Close settings"
            onClick={() => dialogReference.current?.close()}
          >
            <X size={18} strokeWidth={1.75} aria-hidden />
          </button>
        </header>
        <nav className="settings-nav" aria-label="Settings sections">
          {SETTINGS_SECTION_GROUPS.map((group) => (
            <ul className="settings-nav-group" key={group[0]}>
              {group.map((groupSection) => {
                const Icon = SETTINGS_SECTION_ICONS[groupSection];
                return (
                  <li key={groupSection}>
                    <button
                      className={`settings-nav-item ${groupSection === shownSection ? 'is-current' : ''}`}
                      type="button"
                      aria-current={groupSection === shownSection ? 'page' : undefined}
                      onClick={() => openSettings(groupSection)}
                    >
                      <Icon size={16} strokeWidth={1.75} aria-hidden />
                      <span>{SETTINGS_SECTION_LABELS[groupSection]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
          {profile && (
            <button
              className="settings-nav-item settings-sign-out"
              type="button"
              onClick={() => {
                dialogReference.current?.close();
                void getAuthClient()?.signOut();
              }}
            >
              <LogOut size={16} strokeWidth={1.75} aria-hidden />
              <span>Sign out</span>
            </button>
          )}
        </nav>
        <div className="settings-pane">
          <SettingsPane section={shownSection} profile={profile} />
        </div>
      </div>
    </dialog>
  );
};
