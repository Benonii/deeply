import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { SkeletonText } from '../components/SkeletonText';
import { HomeAnimation } from './HomeAnimation';

import type { AccountProfile } from '../types';

function readFirstName(profile: AccountProfile | null | undefined): string | null {
  const firstName = profile?.name?.trim().split(/\s+/)[0];
  return firstName ? firstName : null;
}

export const ChatWelcome = () => {
  const profile = useQuery(anyApi.wallet.me) as AccountProfile | null | undefined;
  const firstName = readFirstName(profile);
  return (
    <div className="chat-welcome">
      <HomeAnimation />
      <h1 className="chat-welcome-head">
        <span className="chat-welcome-line">The unstoppable urge to learn</span>{' '}
        <span className="chat-welcome-line">everything</span>
      </h1>
      <p className="chat-welcome-lede">
        {profile === undefined ? (
          <SkeletonText width="18em" />
        ) : firstName ? (
          `Hey ${firstName}, what are we learning today?`
        ) : (
          'What are we learning today?'
        )}
      </p>
    </div>
  );
};
