import { Link } from '@farm.js/core/client';

export const ChatMissing = () => (
  <div className="chat-column chat-signed-out">
    <h1 className="chat-welcome-head">That chat is not here.</h1>
    <p className="chat-welcome-lede">It may belong to another account, or the link is wrong.</p>
    <p className="chat-note">
      <Link href="/">Start a new chat</Link>
    </p>
  </div>
);
