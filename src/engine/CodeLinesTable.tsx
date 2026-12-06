import { ArrowUp } from 'lucide-react';
import { Fragment } from 'react';

import { highlight } from './highlight';

interface CodeLinesTableProps {
  lines: { number: number | null; text: string }[];
  notes: Map<number, string>;
  lang: string;
}

export const CodeLinesTable = ({ lines, notes, lang }: CodeLinesTableProps) => (
  <div className="cd-code">
    <table>
      <tbody>
        {lines.map(({ text, number }, index) => {
          const note = number === null ? undefined : notes.get(number);
          return (
            <Fragment key={index}>
              <tr className={number === null ? 'elide' : note ? 'noted' : ''}>
                <td className="ln">{number ?? '⋮'}</td>
                <td>{number === null ? '// …' : highlight(text, lang)}</td>
              </tr>
              {note && (
                <tr className="note">
                  <td className="ln" />
                  <td>
                    <span className="cd-note">
                      <ArrowUp size={14} aria-hidden />
                      <span>{note}</span>
                    </span>
                  </td>
                </tr>
              )}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  </div>
);
