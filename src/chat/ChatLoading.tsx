import { SkeletonText } from '../components/SkeletonText';
import { ChatComposerSkeleton } from './ChatComposerSkeleton';

const REPLY_LINE_WIDTHS = ['94%', '88%', '62%'];

export const ChatLoading = () => (
  <div className="chat" aria-busy="true">
    <div className="chat-viewport">
      <div className="chat-column">
        <div className="chat-row chat-row-user">
          <div className="chat-said">
            <p>
              <SkeletonText width="12em" />
            </p>
          </div>
        </div>
        <div className="chat-row chat-row-assistant">
          <div className="chat-reply">
            <p>
              {REPLY_LINE_WIDTHS.map((width) => (
                <span key={width}>
                  <SkeletonText width={width} />
                  <br />
                </span>
              ))}
            </p>
          </div>
        </div>
      </div>
    </div>
    <div className="chat-dock">
      <div className="chat-column">
        <ChatComposerSkeleton />
      </div>
    </div>
  </div>
);
