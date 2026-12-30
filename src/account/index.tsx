import { CreditCard, FolderGit2, Keyboard, LogIn, LogOut } from 'lucide-react';
import { useId, useState } from 'react';
import { useConvexAuth, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { Link } from '@farm.js/core/client';
import { ShortcutsDialog } from '../components/ShortcutsDialog';
import { useConvexClient } from '../platform/convexClient';
import { FREE_COURSES_TEXT } from '../../convex/lib/pricing';
import { getAuthClient } from '../lib/authClient';
import { usePopover } from '../lib/usePopover';
import { AccountButtonSkeleton } from './AccountButtonSkeleton';
import { ColorSchemeChoices } from './ColorSchemeChoices';
import { requestSignIn } from './host';
import './account.css';

import type { AccountProfile } from '../types';

const api = anyApi;

export function openSignIn(reason?: string) {
  requestSignIn({ reason });
}

export function useCredits(): number | null | undefined {
  const client = useConvexClient();
  if (!client) return null;
  const me = useQuery(api.wallet.me) as AccountProfile | null | undefined;
  return me === undefined ? undefined : me ? readCredits(me) : null;
}

export function readCredits(me: AccountProfile): number {
  return me.isUnlimited ? Number.POSITIVE_INFINITY : me.credits;
}

export function formatCredits(credits: number): string {
  return Number.isFinite(credits) ? String(credits) : 'Unlimited';
}

export function AccountButton({ hasMenu = false }: { hasMenu?: boolean }) {
  const client = useConvexClient();
  if (!client) return null;
  return <AccountButtonInner hasMenu={hasMenu} />;
}

function AccountButtonInner({ hasMenu }: { hasMenu: boolean }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useQuery(api.wallet.me) as AccountProfile | null | undefined;
  if (isLoading || (isAuthenticated && me === undefined)) return <AccountButtonSkeleton hasMenu={hasMenu} />;
  if (!isAuthenticated || !me) {
    return (
      <button
        type="button"
        className="acc-btn"
        aria-label={`Sign in. ${FREE_COURSES_TEXT}`}
        title="Sign in"
        onClick={() => openSignIn()}
      >
        <LogIn className="acc-btn-sign-in-icon" aria-hidden />
        <span className="acc-btn-name">Sign in</span>
        <span className="acc-btn-hint">{FREE_COURSES_TEXT}</span>
      </button>
    );
  }
  if (hasMenu) return <AccountQuickMenu me={me} />;
  return (
    <Link className="acc-btn acc-btn-user" href="/account" title="Account and credits">
      <Avatar me={me} />
      <span className="acc-btn-name">{me.name || me.email}</span>
      <span className={`acc-pill ${readCredits(me) <= 5 ? 'low' : ''}`}>{formatCredits(readCredits(me))} cr</span>
    </Link>
  );
}

export function Avatar({ me, size = 24 }: { me: Pick<AccountProfile, 'image' | 'name' | 'email'>; size?: number }) {
  const initial = (me.name || me.email || '?').trim().charAt(0).toUpperCase();
  return me.image ? (
    <img className="acc-avatar" src={me.image} alt="" width={size} height={size} referrerPolicy="no-referrer" />
  ) : (
    <span className="acc-avatar acc-avatar-initial" style={{ width: size, height: size }}>
      {initial}
    </span>
  );
}

function AccountQuickMenu({ me }: { me: AccountProfile }) {
  const { isOpen, setIsOpen, rootReference } = usePopover<HTMLDivElement>();
  const menuID = useId();
  const [isShowingShortcuts, setIsShowingShortcuts] = useState(false);
  return (
    <div className="acc-quick" ref={rootReference}>
      <button
        className="acc-btn acc-btn-user acc-btn-plain"
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={menuID}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Avatar me={me} />
        <span className="acc-btn-name">{me.name || me.email}</span>
        <span className={`acc-pill ${readCredits(me) <= 5 ? 'low' : ''}`}>{formatCredits(readCredits(me))} cr</span>
      </button>
      {isOpen && (
        <div id={menuID} className="acc-quick-menu" role="menu">
          <p className="acc-quick-email">{me.email}</p>
          <ColorSchemeChoices isInMenu />
          <Link className="acc-quick-item" role="menuitem" href="/account" onClick={() => setIsOpen(false)}>
            <CreditCard size={15} strokeWidth={1.75} aria-hidden />
            Credits and plan
          </Link>
          <button
            className="acc-quick-item acc-quick-shortcuts"
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              setIsShowingShortcuts(true);
            }}
          >
            <Keyboard size={15} strokeWidth={1.75} aria-hidden />
            Keyboard shortcuts
          </button>
          <a
            className="acc-quick-item"
            role="menuitem"
            href="https://github.com/Benonii/deeply"
            target="_blank"
            rel="noreferrer"
          >
            <FolderGit2 size={15} strokeWidth={1.75} aria-hidden />
            Source code
          </a>
          <button
            className="acc-quick-item"
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              void getAuthClient()?.signOut();
            }}
          >
            <LogOut size={15} strokeWidth={1.75} aria-hidden />
            Sign out
          </button>
          <p className="acc-quick-note">Course content about third-party projects is unofficial.</p>
        </div>
      )}
      {isShowingShortcuts && <ShortcutsDialog onClose={() => setIsShowingShortcuts(false)} />}
    </div>
  );
}
