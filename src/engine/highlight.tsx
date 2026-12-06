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

export function highlightLines(code: string, lang = 'ts'): ReactNode[][] {
  const lines: ReactNode[][] = [[]];
  for (const token of tokenize(code, lang)) {
    let pieceStart = token.start;
    token.text.split('\n').forEach((piece, pieceIndex) => {
      if (pieceIndex > 0) lines.push([]);
      if (piece !== '')
        lines.at(-1)?.push(
          token.className ? (
            <span key={pieceStart} className={token.className}>
              {piece}
            </span>
          ) : (
            piece
          )
        );
      pieceStart += piece.length + 1;
    });
  }
  return lines;
}
