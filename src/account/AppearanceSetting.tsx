import { saveColorScheme, useColorScheme } from '../engine/colorScheme';

import type { ColorScheme } from '../engine/colorScheme';

const SCHEME_OPTIONS: { scheme: ColorScheme; label: string }[] = [
  { scheme: 'light', label: 'Light' },
  { scheme: 'dark', label: 'Dark' }
];

export function AppearanceSetting() {
  const currentScheme = useColorScheme();
  return (
    <section className="acc-section">
      <h2>Appearance</h2>
      <div className="acc-scheme" role="radiogroup" aria-label="Color scheme">
        {SCHEME_OPTIONS.map(({ scheme, label }) => (
          <button
            key={scheme}
            type="button"
            role="radio"
            aria-checked={currentScheme === scheme}
            className={`acc-scheme-option ${currentScheme === scheme ? 'on' : ''}`}
            onClick={() => saveColorScheme(scheme)}
          >
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}
