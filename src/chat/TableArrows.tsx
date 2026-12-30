import { ArrowLeft, ArrowRight } from 'lucide-react';

import type { TableArrowsProps } from '../types';

export const TableArrows = ({ hasMoreBefore, hasMoreAfter, onScroll }: TableArrowsProps) => (
  <div className="chat-table-arrows">
    <button
      type="button"
      className="chat-action"
      onClick={() => onScroll(-1)}
      disabled={!hasMoreBefore}
      aria-label="Show earlier columns"
    >
      <ArrowLeft size={14} aria-hidden />
    </button>
    <button
      type="button"
      className="chat-action"
      onClick={() => onScroll(1)}
      disabled={!hasMoreAfter}
      aria-label="Show more columns"
    >
      <ArrowRight size={14} aria-hidden />
    </button>
  </div>
);
