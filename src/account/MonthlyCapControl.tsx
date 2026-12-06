import { useEffect, useRef, useState } from 'react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';
import { MAX_MONTHLY_CAP_MICROS, MIN_MONTHLY_CAP_MICROS } from '../../convex/lib/billingPolicy';
import { formatPrice, toDollars, toMicros } from '../lib/money';
import { MONTHLY_CAP_ANCHOR } from './spendCopy';

import type { FormEvent } from 'react';

interface MonthlyCapControlProps {
  monthlyCapMicros: number;
}

export const MonthlyCapControl = ({ monthlyCapMicros }: MonthlyCapControlProps) => {
  const setMonthlyCap = useMutation(anyApi.spending.setMonthlyCap);
  const inputReference = useRef<HTMLInputElement>(null);
  const [draftDollars, setDraftDollars] = useState(String(toDollars(monthlyCapMicros)));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draftMicros = toMicros(Number(draftDollars));
  const isUnchanged = draftDollars === '' || draftMicros === monthlyCapMicros;

  useEffect(() => setDraftDollars(String(toDollars(monthlyCapMicros))), [monthlyCapMicros]);
  useEffect(() => {
    if (location.hash === `#${MONTHLY_CAP_ANCHOR}`) inputReference.current?.focus();
  }, []);

  const saveCap = async (event: FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    try {
      const savedMicros = (await setMonthlyCap({ capMicros: draftMicros })) as number | null;
      if (savedMicros !== null) setDraftDollars(String(toDollars(savedMicros)));
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : String(caughtError));
    }
    setIsSaving(false);
  };

  return (
    <form className="acc-cap" id={MONTHLY_CAP_ANCHOR} onSubmit={saveCap}>
      <label className="acc-cap-label" htmlFor={`${MONTHLY_CAP_ANCHOR}-input`}>
        Monthly cap
      </label>
      <span className="acc-cap-field">
        <span className="acc-cap-unit" aria-hidden>
          $
        </span>
        <input
          ref={inputReference}
          id={`${MONTHLY_CAP_ANCHOR}-input`}
          className="acc-keys-input acc-cap-input"
          type="number"
          inputMode="numeric"
          min={toDollars(MIN_MONTHLY_CAP_MICROS)}
          max={toDollars(MAX_MONTHLY_CAP_MICROS)}
          step={1}
          value={draftDollars}
          onChange={(event) => setDraftDollars(event.target.value)}
        />
      </span>
      <button className="acc-secondary" type="submit" disabled={isUnchanged || isSaving}>
        {isSaving ? 'Saving…' : 'Save'}
      </button>
      <p className="acc-fine acc-cap-hint">
        {formatPrice(MIN_MONTHLY_CAP_MICROS)} to {formatPrice(MAX_MONTHLY_CAP_MICROS)}. Use pauses at the cap until next
        month.
      </p>
      {error && <p className="acc-error acc-cap-hint">{error}</p>}
    </form>
  );
};
