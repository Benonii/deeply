import { Link } from '@farm.js/core/client';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

interface ClaudeConnection {
  isConnected: boolean;
}

export const ConnectClaudePrompt = () => {
  const connection = useQuery(anyApi.claudeConnection.mine) as ClaudeConnection | null | undefined;
  if (!connection || connection.isConnected) return null;
  return (
    <div className="ccard-connect">
      <p>Connect your Claude so it can build this course.</p>
      <Link className="btn primary ccard-connect-button" href="/account#connect-claude">
        Connect Claude
      </Link>
    </div>
  );
};
