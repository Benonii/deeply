import { AgentKeys } from '../account/AgentKeys';
import { ConnectedApps } from '../account/ConnectedApps';

export const ConnectSettings = () => (
  <div className="settings-section">
    <ConnectedApps />
    <AgentKeys />
  </div>
);
