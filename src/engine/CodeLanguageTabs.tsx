import { chooseCodeLanguage } from './codeLanguage';
import { normalizeLanguage } from '../../convex/lib/codeVersions';

import type { CodeVariant } from '../../convex/lib/courseSchema';

interface CodeLanguageTabsProps {
  versions: CodeVariant[];
  shownLanguage: string;
}

const LANGUAGE_NAMES: Record<string, string> = {
  python: 'Python',
  typescript: 'TypeScript',
  javascript: 'JavaScript',
  sql: 'SQL',
  bash: 'Bash'
};

const nameLanguage = (lang: string): string => LANGUAGE_NAMES[normalizeLanguage(lang)] ?? lang;

export const CodeLanguageTabs = ({ versions, shownLanguage }: CodeLanguageTabsProps) => (
  <div className="code-tabs">
    <div className="seg" role="tablist" aria-label="Code language">
      {versions.map((version) => {
        const isShown = version.lang === shownLanguage;
        return (
          <button
            key={version.lang}
            type="button"
            role="tab"
            aria-selected={isShown}
            className={isShown ? 'on' : undefined}
            onClick={() => chooseCodeLanguage(normalizeLanguage(version.lang))}
          >
            {nameLanguage(version.lang)}
          </button>
        );
      })}
    </div>
  </div>
);
