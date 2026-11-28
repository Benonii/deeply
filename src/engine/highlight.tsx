import { tokenize } from './tokenize';

import type { ReactNode } from 'react';

export function highlight(code: string, lang = 'ts'): ReactNode[] {
  return tokenize(code, lang).map((token) =>
    token.className ? (
      <span key={token.start} className={token.className}>
        {token.text}
      </span>
    ) : (
      token.text
    )
  );
}
