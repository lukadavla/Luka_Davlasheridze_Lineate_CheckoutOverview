import { formatMoney } from '../utils/format.js';
import styles from './OrderSheet.module.css';

/**
 * A page from the store's order pad. An order that is still being filled in is the yellow sheet.
 * A placed order has a number and is the pink sheet, the customer's copy.
 */
export function OrderSheet({ number, children }) {
  const isPlaced = number !== undefined;
  return (
    <section
      aria-label={isPlaced ? `Order ${number}` : 'Order summary'}
      className={`${styles.sheet} ${isPlaced ? styles.placed : styles.draft}`}
    >
      <div className={styles.heading}>
        <h2>{isPlaced ? 'Your copy' : 'Order'}</h2>
        <p>
          No. <span className={styles.number}>{number}</span>
        </p>
      </div>
      {children}
    </section>
  );
}

/** The amounts on a sheet. Without lines it shows only the totals. */
export function OrderTable({ lines, totals, isUpdating = false }) {
  return (
    <table className={styles.table} aria-busy={isUpdating}>
      <caption className="visually-hidden">Items and totals</caption>
      {lines && (
        <>
          <thead>
            <tr>
              <th scope="col">Qty</th>
              <th scope="col">Item</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={line.productId}>
                <td>{line.quantity}</td>
                <td>{line.name}</td>
                <td>{formatMoney(line.lineTotalCents)}</td>
              </tr>
            ))}
          </tbody>
        </>
      )}
      <tfoot>
        <TotalRow label="Subtotal" cents={totals.subtotalCents} />
        <TotalRow label="Shipping" cents={totals.shippingCents} zeroText="Free" />
        <TotalRow label="Tax" cents={totals.taxCents} />
        <TotalRow label="Total" cents={totals.totalCents} className={styles.total} />
      </tfoot>
    </table>
  );
}

function TotalRow({ label, cents, zeroText, className }) {
  return (
    <tr className={className}>
      <th scope="row" colSpan={2}>
        {label}
      </th>
      <td>{cents === 0 && zeroText ? zeroText : formatMoney(cents)}</td>
    </tr>
  );
}
