import { useSyncExternalStore } from 'react';
import { navigateTo } from '@farm.js/core/client';

import { readSettingsHref, readSettingsSection, SETTINGS_PAGE_PATH } from './settingsSections';

import type { SettingsSection } from './settingsSections';

export interface SettingsState {
  isOpen: boolean;
  section: SettingsSection | null;
}

const CLOSED_SETTINGS: SettingsState = { isOpen: false, section: null };

let settingsState: SettingsState = CLOSED_SETTINGS;
let mountedDialogCount = 0;
const listeners = new Set<() => void>();

function publish(nextState: SettingsState) {
  settingsState = nextState;
  for (const listener of listeners) listener();
}

function writeSectionToAddress(section: SettingsSection | null) {
  const { pathname, search } = window.location;
  window.history.replaceState(window.history.state, '', readSettingsHref(pathname, search, section));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readSettingsState() {
  return settingsState;
}

export function useSettingsState(): SettingsState {
  return useSyncExternalStore(subscribe, readSettingsState, () => CLOSED_SETTINGS);
}

export function openSettings(section: SettingsSection | null = null) {
  writeSectionToAddress(section);
  publish({ isOpen: true, section });
}

export function registerSettingsDialog() {
  mountedDialogCount += 1;
  openSettingsFromAddress();
  return () => {
    mountedDialogCount -= 1;
  };
}

export function isSettingsDialogMounted() {
  return mountedDialogCount > 0;
}

function openSettingsFromAddress() {
  const section = readSettingsSection(window.location.search);
  if (section || window.location.pathname === SETTINGS_PAGE_PATH) publish({ isOpen: true, section });
}

export function showSettingsList() {
  writeSectionToAddress(null);
  publish({ isOpen: true, section: null });
}

export function closeSettings() {
  publish(CLOSED_SETTINGS);
  if (window.location.pathname === SETTINGS_PAGE_PATH) {
    navigateTo('/');
    return;
  }
  writeSectionToAddress(null);
}
