import { useId } from 'react';

import { readTableRow } from '../../convex/chat/diagram';
import { Inline } from '../engine/md';
import { TableArrows } from './TableArrows';
import { TableCellText } from './TableCellText';
import { useScrollEdges } from './useScrollEdges';

import type { DrawnTableProps } from '../types';

export const DrawnTable = ({ table }: DrawnTableProps) => {
  const headingID = useId();
  const { scrollReference, hasMoreBefore, hasMoreAfter, updateEdges, scrollSideways } = useScrollEdges();
  const isScrollable = hasMoreBefore || hasMoreAfter;
  return (
    <figure className="chat-table">
      <figcaption className="flow-head">
        <div id={headingID}>
          <div className="flow-kicker">Table</div>
          {table.title && <div className="flow-title">{table.title}</div>}
        </div>
        {isScrollable && (
          <TableArrows hasMoreBefore={hasMoreBefore} hasMoreAfter={hasMoreAfter} onScroll={scrollSideways} />
        )}
      </figcaption>
      <div className="chat-table-frame" data-more-before={hasMoreBefore} data-more-after={hasMoreAfter}>
        <section
          className="chat-table-scroll"
          ref={scrollReference}
          onScroll={updateEdges}
          tabIndex={isScrollable ? 0 : undefined}
          aria-labelledby={isScrollable ? headingID : undefined}
        >
          <table aria-labelledby={headingID}>
            <thead>
              <tr>
                {table.columns.map((column, columnIndex) => (
                  <th key={columnIndex} scope="col">
                    <Inline text={column} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, rowIndex) => {
                const { label, valueTexts } = readTableRow(table, row);
                return (
                  <tr key={rowIndex}>
                    <th scope="row">
                      <div className="chat-table-label">
                        <TableCellText text={label} />
                      </div>
                    </th>
                    {valueTexts.map((text, valueIndex) => (
                      <td key={valueIndex}>
                        <TableCellText text={text} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
      {table.caption && <div className="flow-caption">{table.caption}</div>}
    </figure>
  );
};
