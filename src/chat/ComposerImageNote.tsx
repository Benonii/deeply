import { useComposerImageNote } from './imageHooks';

export const ComposerImageNote = () => {
  const note = useComposerImageNote();
  return (
    <p className={`chat-composer-note${note?.kind === 'error' ? ' is-error' : ''}`} aria-live="polite">
      {note?.message}
    </p>
  );
};
