import { CircleUser, CreditCard, Gauge, Palette, Plug } from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

export const SETTINGS_SECTIONS = ['profile', 'usage', 'plan', 'appearance', 'connect'] as const;

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export const SETTINGS_PARAMETER = 'settings';

export const SETTINGS_PAGE_PATH = '/account';

export const SETTINGS_SECTION_LABELS: Record<SettingsSection, string> = {
  profile: 'Profile',
  usage: 'Usage',
  plan: 'Plan and billing',
  appearance: 'Appearance',
  connect: 'Connect Claude'
};

export const SETTINGS_SECTION_ICONS: Record<SettingsSection, LucideIcon> = {
  profile: CircleUser,
  usage: Gauge,
  plan: CreditCard,
  appearance: Palette,
  connect: Plug
};

export const SETTINGS_SECTION_GROUPS: SettingsSection[][] = [
  ['profile', 'usage', 'plan'],
  ['appearance', 'connect']
];

export function isSettingsSection(candidate: string | null): candidate is SettingsSection {
  return SETTINGS_SECTIONS.some((section) => section === candidate);
}

export function readSettingsSection(search: string): SettingsSection | null {
  const section = new URLSearchParams(search).get(SETTINGS_PARAMETER);
  return isSettingsSection(section) ? section : null;
}

export function readSettingsHref(pathname: string, search: string, section: SettingsSection | null): string {
  const parameters = new URLSearchParams(search);
  if (section) parameters.set(SETTINGS_PARAMETER, section);
  else parameters.delete(SETTINGS_PARAMETER);
  const query = parameters.toString();
  return query ? `${pathname}?${query}` : pathname;
}
