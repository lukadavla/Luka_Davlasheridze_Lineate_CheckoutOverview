import { useId, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { usePlaceOrder, useQuote } from '../api/queries.js';
import { useCart } from '../cart/cart-context.js';
import { Loaded } from '../components/Loaded.jsx';
import { Notice } from '../components/Notice.jsx';
import { OrderSheet, OrderTable } from '../components/OrderSheet.jsx';
import { StockNotice } from '../components/StockNotice.jsx';
import { createKey } from '../utils/create-key.js';
import { formatMoney } from '../utils/format.js';
import { usePageTitle } from '../utils/use-page-title.js';
import styles from './CheckoutPage.module.css';
import { CUSTOMER_FIELDS, findMistakes, getServerMistakes } from './customer-fields.js';
import { loadCustomer, saveCustomer } from './customer-storage.js';

const readForm = (form) => Object.fromEntries(new FormData(form));

export function CheckoutPage() {
  usePageTitle('Checkout');
  const cart = useCart();
  const quote = useQuote(cart.items);
  const placeOrder = usePlaceOrder();
  const navigate = useNavigate();
  const [savedCustomer] = useState(loadCustomer);
  const [mistakes, setMistakes] = useState({});
  // Stays the same for every attempt on this page, so trying again cannot create a second order.
  const [idempotencyKey] = useState(createKey);

  // The cart is also empty for a moment after a successful order, just before that order opens.
  if (cart.items.length === 0 && !placeOrder.isSuccess) return <Navigate to="/cart" replace />;

  const isReady = quote.data?.canOrder && !quote.isPlaceholderData && !placeOrder.isPending;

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
        idempotencyKey,
        customer,
        items: cart.items,
        expectedTotalCents: quote.data.totalCents,
      },
      {
        onSuccess: (order) => {
          navigate(`/orders/${order.id}`, { replace: true, state: { justPlaced: true } });
          cart.clear();
        },
        onError: (error) => showMistakes(form, getServerMistakes(error)),
      },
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
                {data.canOrder && placeOrder.isError && <OrderError error={placeOrder.error} />}
                <button type="submit" className="button" aria-disabled={!isReady}>
                  {placeOrder.isPending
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
  NO_ANSWER:
    'The store did not answer. You can safely place the order again: it will not be created twice.',
};

function OrderError({ error }) {
  return (
    <Notice tone="problem">
      <p>{ORDER_ERRORS[error.code] ?? error.message}</p>
    </Notice>
  );
}
