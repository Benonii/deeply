import { usePhonePairing } from './phonePairingHooks';

export const PhoneSignIn = () => {
  const { openSignInPage, checkCode, isFinishing, error } = usePhonePairing();
  return (
    <div className="acc-providers">
      <button type="button" className="acc-provider" disabled={isFinishing} onClick={openSignInPage}>
        {checkCode ? 'Open the browser again' : 'Continue with Google or GitHub'}
      </button>
      {checkCode && !isFinishing && (
        <p className="acc-muted">
          Check that the page shows <span className="acc-code">{checkCode}</span>, then approve.
        </p>
      )}
      {isFinishing && <p className="acc-muted">Signing you in…</p>}
      {error && <p className="acc-error">{error}</p>}
    </div>
  );
};
