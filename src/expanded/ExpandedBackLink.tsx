import { Link } from '@farm.js/core/client';

import { PaneIcon } from '../chat/PaneIcon';

import type { MouseEvent } from 'react';

interface ExpandedBackLinkProps {
  href: string;
  isWaiting?: boolean;
  onClick?: (event: MouseEvent) => void;
}

export const ExpandedBackLink = ({ href, isWaiting = false, onClick }: ExpandedBackLinkProps) => (
  <Link href={href} className="xwin-back" aria-busy={isWaiting || undefined} onClick={onClick}>
    <PaneIcon name="previous" />
    <span className="xwin-back-long">Back to chat</span>
    <span className="xwin-back-short">Chat</span>
  </Link>
);
