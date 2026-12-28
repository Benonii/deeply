import { saveColorSchemeChoice, useColorSchemeChoice } from '../engine/colorScheme';
import { COLOR_SCHEME_CHOICES } from './colorSchemeOptions';

interface ColorSchemeChoicesProps {
  isInMenu?: boolean;
}

export const ColorSchemeChoices = ({ isInMenu = false }: ColorSchemeChoicesProps) => {
  const currentChoice = useColorSchemeChoice();
  return (
    <div className={`acc-scheme ${isInMenu ? 'is-compact' : ''}`} role="radiogroup" aria-label="Color scheme">
      {COLOR_SCHEME_CHOICES.map(({ key: choice, label }) => (
        <button
          key={choice}
          type="button"
          role="radio"
          aria-checked={currentChoice === choice}
          className={`acc-scheme-option ${currentChoice === choice ? 'on' : ''}`}
          onClick={() => saveColorSchemeChoice(choice)}
        >
          {label}
        </button>
      ))}
    </div>
  );
};
