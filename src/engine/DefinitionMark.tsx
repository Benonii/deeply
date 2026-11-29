import { TermPopover } from './TermPopover';

interface DefinitionMarkProps {
  display: string;
  definition: string;
}

export const DefinitionMark = ({ display, definition }: DefinitionMarkProps) => (
  <TermPopover label={display} name={display} definition={definition} />
);
