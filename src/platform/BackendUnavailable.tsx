import { Themed } from './Themed';
import { DEEPLY_BRAND } from '../engine/theme';

export const BackendUnavailable = () => (
  <Themed brand={DEEPLY_BRAND}>
    <main className="main">
      <div className="page-head">
        <h1>Deeply can't load right now.</h1>
        <p className="lede">The Deeply server isn't answering. Your chats and courses are safe.</p>
        <button className="btn ghost" type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    </main>
  </Themed>
);
