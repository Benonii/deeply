import { useCallback, useEffect, useState } from 'react';
import { platform } from '@farm.js/core/platform';
import { PRODUCTION_WEB_URL } from '../lib/deployment';
import { CopyButton } from '../engine/kit';
import { listConnectedApps, revokeConnectedApp } from '../lib/appConsent';

import type { ConnectedAppView } from '../../convex/lib/types';

function readConnectorURL(): string {
  return `${platform() === 'desktop' ? PRODUCTION_WEB_URL : location.origin}/api/mcp`;
}

export function ConnectedApps() {
  const [apps, setApps] = useState<ConnectedAppView[] | undefined>(undefined);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    listConnectedApps().then(setApps, (caughtError) => {
      setApps([]);
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    });
  }, []);

  useEffect(refresh, [refresh]);

  const revoke = async (clientId: string) => {
    setRevoking(clientId);
    setError(null);
    try {
      await revokeConnectedApp(clientId);
      refresh();
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
    setRevoking(null);
  };

  return (
    <section className="settings-group" id="connect-claude">
      <h3 className="settings-heading">Connect Claude</h3>
      <p className="settings-row-detail">
        Let Claude build courses for you. They're free and never count toward your limit. In Claude, add a custom
        connector with this URL and sign in.
      </p>
      <div className="settings-row">
        <code className="settings-code">{readConnectorURL()}</code>
        <CopyButton get={readConnectorURL} label="Copy the connector URL" />
      </div>
      <h3 className="settings-subheading">Connected apps</h3>
      {apps === undefined && <p className="acc-muted">Loading connected apps…</p>}
      {apps && apps.length === 0 && <p className="acc-fine">No apps connected yet.</p>}
      {apps && apps.length > 0 && (
        <table className="acc-table acc-keys-table">
          <tbody>
            {apps.map((app) => (
              <tr key={app.clientId}>
                <td>{app.name}</td>
                <td className="acc-when">connected {new Date(app.connectedAt).toLocaleString()}</td>
                <td className="acc-keys-revoke">
                  <button type="button" disabled={revoking === app.clientId} onClick={() => revoke(app.clientId)}>
                    {revoking === app.clientId ? 'Disconnecting…' : 'Disconnect'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {error && <p className="acc-error">{error}</p>}
    </section>
  );
}
