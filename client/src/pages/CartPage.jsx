import { useRef } from 'react';
import { Link } from 'react-router';
import { useQuote } from '../api/queries.js';
import { MAX_QUANTITY } from '../cart/cart-changes.js';
import { useCart } from '../cart/cart-context.js';
import { describeProblem } from '../cart/stock-problems.js';
import { Loaded } from '../components/Loaded.jsx';
import { Notice } from '../components/Notice.jsx';
import { OrderSheet, OrderTable } from '../components/OrderSheet.jsx';
import { QuantityStepper } from '../components/QuantityStepper.jsx';
import { StockNotice } from '../components/StockNotice.jsx';
import { UnconfirmedNotice } from '../components/UnconfirmedNotice.jsx';
import { formatMoney } from '../utils/format.js';
import { usePageTitle } from '../utils/use-page-title.js';
import styles from './CartPage.module.css';

export function CartPage() {
  usePageTitle('Cart');
  const cart = useCart();
  const quote = useQuote(cart);
  const heading = useRef(null);
  const isEmpty = cart.items.length === 0;

  function removeItem(productId) {
    cart.remove(productId);
    // The button that had the focus is gone now. Without this, keyboard users start from the top.
    heading.current.focus();
  }

  return (
    <>
      <h1 ref={heading} tabIndex={-1} className={styles.heading}>
        {isEmpty ? 'Your cart is empty' : 'Your cart'}
      </h1>

      {isEmpty ? (
        <>
          {cart.orderKey && (
            <Notice>
              <p>
                The store did not confirm your last order. Check{' '}
                <Link to="/orders">your orders</Link> to see if it went through.
              </p>
            </Notice>
          )}
          <Link to="/" className="button">
            Go to the shop
          </Link>
        </>
      ) : (
        <Loaded query={quote} placeholder={<p role="status">Loading your cart</p>}>
          {(data) => (
            <div className={styles.layout}>
              <div className={styles.lines}>
                <UnconfirmedNotice />
                {!data.canOrder && <StockNotice lines={data.lines} />}
                <CartLines
                  quote={data}
                  isUpdating={quote.isPlaceholderData}
                  onRemove={removeItem}
                />
              </div>
              <CartSummary quote={data} isUpdating={quote.isPlaceholderData} />
            </div>
          )}
        </Loaded>
      )}
    </>
  );
}

function CartLines({ quote, isUpdating, onRemove }) {
  const cart = useCart();
  const linesById = new Map(quote.lines.map((line) => [line.productId, line]));

  return (
    <ul className={styles.list}>
      {cart.items.map(({ productId, quantity }) => {
        const line = linesById.get(productId);
        // Just added in another tab. It appears as soon as the server has priced it.
        if (!line) return null;

        return (
          <li key={productId} className={styles.line}>
            <img src={line.imageUrl} alt="" width="320" height="240" />
            <div className={styles.name}>
              <h2>{line.name}</h2>
              <p>{formatMoney(line.unitPriceCents)} each</p>
              {line.problem && <p className={styles.problem}>{describeProblem(line)}</p>}
            </div>
            <div className={styles.quantity}>
              <QuantityStepper
                name={line.name}
                value={quantity}
                max={Math.min(line.stock, MAX_QUANTITY)}
                onChange={(newQuantity) => cart.setQuantity(productId, newQuantity)}
              />
              <p className={styles.amount} aria-busy={isUpdating}>
                {formatMoney(line.lineTotalCents)}
              </p>
            </div>
            <button type="button" className={styles.remove} onClick={() => onRemove(productId)}>
              Remove <span className="visually-hidden">{line.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function CartSummary({ quote, isUpdating }) {
  return (
    <div className={styles.summary}>
      <OrderSheet>
        <OrderTable totals={quote} isUpdating={isUpdating} />
        {quote.missingForFreeShippingCents > 0 && (
          <p>Add {formatMoney(quote.missingForFreeShippingCents)} more for free shipping.</p>
        )}
        {quote.canOrder ? (
          <Link to="/checkout" className="button">
            Go to checkout
          </Link>
        ) : (
          <button type="button" className="button" disabled>
            Go to checkout
          </button>
        )}
      </OrderSheet>
    </div>
  );
}
