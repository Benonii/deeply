import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { SkeletonText } from '../components/SkeletonText';
import { HomeAnimation } from './HomeAnimation';
import { readGreetingName } from './welcomeName';

import type { AccountProfile } from '../types';

export const ChatWelcome = () => {
  const profile = useQuery(anyApi.wallet.me) as AccountProfile | null | undefined;
  const greetingName = readGreetingName(profile?.name);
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
        ) : greetingName ? (
          `Hey ${greetingName}, what are we learning today?`
        ) : (
          'What are we learning today?'
        )}
      </p>
    </div>
  );
};
