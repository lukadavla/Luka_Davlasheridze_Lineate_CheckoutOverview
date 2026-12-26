import { useState } from 'react';
import styles from './QuantityStepper.module.css';

/** Changes a quantity from 1 to max, one at a time or by typing a number. */
export function QuantityStepper({ name, value, max, onChange }) {
  // What is being typed. It counts only after Enter or on leaving the field, so "12" is not read as "1".
  const [draft, setDraft] = useState(null);

  function applyDraft() {
    const typed = Number.parseInt(draft, 10);
    if (typed >= 1) onChange(Math.min(typed, max));
    setDraft(null);
  }

  return (
    <div role="group" aria-label={`Quantity of ${name}`} className={styles.stepper}>
      <button
        type="button"
        aria-label={`One less ${name}`}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        &minus;
      </button>
      <input
        aria-label={`Quantity of ${name}`}
        inputMode="numeric"
        maxLength={3}
        value={draft ?? value}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, ''))}
        onKeyDown={(event) => event.key === 'Enter' && applyDraft()}
        onBlur={applyDraft}
      />
      <button
        type="button"
        aria-label={`One more ${name}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
