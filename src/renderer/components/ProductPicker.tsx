import { useState } from 'react';
import { APP_NAME, PRODUCTS } from '../../shared/product';

interface ProductPickerProps {
  /** Id of the toolkit in use, or null on a first launch. */
  current: string | null;
  /** Start working with a toolkit. A rejection is shown here, e.g. while a task is running. */
  onChoose: (productId: string) => Promise<void> | void;
  /** Go back without changing anything. Absent on a first launch: there is nothing to go back to. */
  onCancel?: () => void;
}

const message = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** The toolkit chooser: every registered product, with what it is for. */
export function ProductPicker({ current, onChoose, onCancel }: ProductPickerProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = (productId: string): void => {
    if (productId === current && onCancel) {
      onCancel();
      return;
    }
    setBusy(true);
    setError(null);
    // On success the window reloads on the new toolkit, so there is nothing to do after.
    Promise.resolve(onChoose(productId)).catch((e: unknown) => {
      setError(message(e));
      setBusy(false);
    });
  };

  return (
    <div className="gate">
      <div className="gate-card">
        <h1>Choose a toolkit</h1>
        <p>
          {APP_NAME} works with one toolkit&rsquo;s project at a time. You can change toolkit later
          from the sidebar.
        </p>
        <div className="picker-list">
          {Object.values(PRODUCTS).map((product) => (
            <button
              key={product.id}
              type="button"
              className={`picker-item${product.id === current ? ' current' : ''}`}
              disabled={busy}
              onClick={() => choose(product.id)}
            >
              <strong>{product.displayName}</strong>
              <span>{product.tagline}</span>
            </button>
          ))}
        </div>
        {error && (
          <div className="banner banner-error">
            <span>{error}</span>
          </div>
        )}
        {onCancel && (
          <button type="button" className="link-btn" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
