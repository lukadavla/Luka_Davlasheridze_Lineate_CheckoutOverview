import { useId, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useIsPlacingOrder, usePlaceOrder, useQuote } from '../api/queries.js';
import { useCart } from '../cart/cart-context.js';
import { Loaded } from '../components/Loaded.jsx';
import { Notice } from '../components/Notice.jsx';
import { OrderSheet, OrderTable } from '../components/OrderSheet.jsx';
import { StockNotice } from '../components/StockNotice.jsx';
import { UnconfirmedNotice } from '../components/UnconfirmedNotice.jsx';
import { formatMoney } from '../utils/format.js';
import { usePageTitle } from '../utils/use-page-title.js';
import styles from './CheckoutPage.module.css';
import { CUSTOMER_FIELDS, findMistakes, getServerMistakes } from './customer-fields.js';
import { loadCustomer, saveCustomer } from './customer-storage.js';

const readForm = (form) => Object.fromEntries(new FormData(form));

export function CheckoutPage() {
  usePageTitle('Checkout');
  const cart = useCart();
  const quote = useQuote(cart);
  const navigate = useNavigate();
  const placeOrder = usePlaceOrder((order) =>
    navigate(`/orders/${order.id}`, {
      replace: true,
      flushSync: true,
      state: { justPlaced: true, isEarlierOrder: order.isEarlierOrder },
    }),
  );
  const isPlacing = useIsPlacingOrder();
  const [savedCustomer] = useState(loadCustomer);
  const [mistakes, setMistakes] = useState({});

  if (cart.items.length === 0) return <Navigate to="/cart" replace />;

  const isReady = quote.data?.canOrder && !quote.isPlaceholderData && !isPlacing;
  const isRefused = placeOrder.error?.isRefusal;

  function handleSubmit(event) {
    event.preventDefault();
    if (!isReady) return;

    const form = event.currentTarget;
    const customer = readForm(form);
    const found = findMistakes(customer);
    showMistakes(form, found);
    if (Object.keys(found).length > 0) return;

    placeOrder.mutate(
      {
        ...cart.startOrder(),
        order: { customer, items: cart.items, expectedTotalCents: quote.data.totalCents },
      },
      { onError: (error) => showMistakes(form, getServerMistakes(error)) },
    );
  }

  function showMistakes(form, found) {
    setMistakes(found);
    const first = CUSTOMER_FIELDS.find(({ name }) => found[name]);
    if (first) form.elements[first.name].focus();
  }

  return (
    <>
      <h1 className={styles.heading}>Checkout</h1>
      <form
        noValidate
        onSubmit={handleSubmit}
        onChange={(event) => saveCustomer(readForm(event.currentTarget))}
        className={styles.layout}
      >
        <fieldset className={styles.fields}>
          <legend>Where should it go?</legend>
          {CUSTOMER_FIELDS.map(({ name, label, type, autoComplete }) => (
            <Field
              key={name}
              name={name}
              label={label}
              type={type}
              autoComplete={autoComplete}
              defaultValue={savedCustomer[name]}
              mistake={mistakes[name]}
              onChange={() => setMistakes((current) => ({ ...current, [name]: undefined }))}
            />
          ))}
        </fieldset>

        <Loaded query={quote} placeholder={<p role="status">Adding up your order</p>}>
          {(data) => (
            <div className={styles.summary}>
              <OrderSheet>
                <OrderTable lines={data.lines} totals={data} isUpdating={quote.isPlaceholderData} />
                {!data.canOrder && <StockNotice lines={data.lines} />}
                {data.canOrder && isRefused && <OrderError error={placeOrder.error} />}
                {!isRefused && <UnconfirmedNotice />}
                <button type="submit" className="button" aria-disabled={!isReady}>
                  {isPlacing
                    ? 'Placing your order'
                    : `Place order for ${formatMoney(data.totalCents)}`}
                </button>
                <Link to="/cart">Change the cart</Link>
              </OrderSheet>
            </div>
          )}
        </Loaded>
      </form>
    </>
  );
}

function Field({ name, label, type = 'text', autoComplete, defaultValue, mistake, onChange }) {
  const id = useId();
  return (
    <div className={styles.field} data-name={name}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        maxLength={name === 'postalCode' ? 20 : 200}
        required
        aria-invalid={Boolean(mistake)}
        aria-describedby={mistake && `${id}-mistake`}
        onChange={onChange}
      />
      {mistake && (
        <p id={`${id}-mistake`} className={styles.mistake}>
          {mistake}
        </p>
      )}
    </div>
  );
}

const ORDER_ERRORS = {
  ITEMS_UNAVAILABLE:
    'The stock changed, so your order was not placed. Check the new total, then place it again.',
  TOTAL_CHANGED: 'A price changed while you were here. Check the new total, then place the order.',
  VALIDATION_ERROR: 'Check the fields marked in red, then place the order.',
};

function OrderError({ error }) {
  return (
    <Notice tone="problem">
      <p>{ORDER_ERRORS[error.code] ?? error.message}</p>
    </Notice>
  );
}
