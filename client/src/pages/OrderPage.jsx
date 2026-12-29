import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { useChangeOrderStatus, useOrder } from '../api/queries.js';
import { Loaded } from '../components/Loaded.jsx';
import { Notice } from '../components/Notice.jsx';
import { OrderSheet, OrderTable } from '../components/OrderSheet.jsx';
import { StatusStamp } from '../components/StatusStamp.jsx';
import { formatDateTime } from '../utils/format.js';
import { usePageTitle } from '../utils/use-page-title.js';
import { OrderNotFoundPage } from './ErrorPages.jsx';
import styles from './OrderPage.module.css';

export function OrderPage() {
  const { orderId } = useParams();
  const order = useOrder(orderId);
  usePageTitle(order.data ? `Order ${order.data.number}` : 'Order');

  if (order.error?.status === 404) return <OrderNotFoundPage />;
  return (
    <Loaded query={order} placeholder={<p role="status">Loading your order</p>}>
      {(data) => <Order order={data} />}
    </Loaded>
  );
}

function Order({ order }) {
  const { state } = useLocation();
  const justPlaced = state?.justPlaced && order.status !== 'cancelled';
  const { customer } = order;

  return (
    <>
      <div className={styles.intro}>
        <h1>{justPlaced ? 'Thank you, your order is in' : `Order ${order.number}`}</h1>
        <p>Placed on {formatDateTime(order.createdAt)}</p>
      </div>

      {state?.isEarlierOrder && (
        <Notice tone="problem">
          <p>
            This order went through on your first try. Changes you made after that are not on it.
          </p>
        </Notice>
      )}

      <div className={styles.layout}>
        <OrderSheet number={order.number}>
          <OrderTable lines={order.items} totals={order} />
          <div className={styles.sheetFooter}>
            <address>
              {customer.name}
              <br />
              {customer.address}
              <br />
              {customer.postalCode} {customer.city}
              <br />
              {customer.country}
            </address>
            <StatusStamp status={order.status} size="large" />
          </div>
        </OrderSheet>

        <OrderStatus order={order} />
      </div>
    </>
  );
}

const STEPS = [
  { status: 'pending', label: 'Order placed' },
  { status: 'paid', label: 'Paid' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
];

const STORE_ACTIONS = {
  paid: 'Mark as paid',
  shipped: 'Mark as shipped',
  delivered: 'Mark as delivered',
};

function OrderStatus({ order }) {
  const changeStatus = useChangeOrderStatus(order.id);
  const currentStep = STEPS.findIndex((step) => step.status === order.status);
  const storeStatus = order.nextStatuses.find((status) => status in STORE_ACTIONS);

  return (
    <div className={styles.status}>
      <section>
        <h2>Status</h2>
        {order.status === 'cancelled' ? (
          <p>This order is cancelled. Its items are back in stock.</p>
        ) : (
          <ol className={styles.steps}>
            {STEPS.map((step, index) => (
              <li
                key={step.status}
                className={index <= currentStep ? styles.done : undefined}
                aria-current={index === currentStep ? 'step' : undefined}
              >
                {step.label}
              </li>
            ))}
          </ol>
        )}
        {order.nextStatuses.includes('cancelled') && (
          <CancelButton
            isPending={changeStatus.isPending}
            onCancel={() => changeStatus.mutate('cancelled')}
          />
        )}
      </section>

      {storeStatus && (
        <section className={styles.store}>
          <h2>Store side</h2>
          <p>
            In a real store only staff would see this. The demo has no logins, so you can move the
            order along yourself.
          </p>
          <button
            type="button"
            className="button"
            disabled={changeStatus.isPending}
            onClick={() => changeStatus.mutate(storeStatus)}
          >
            {STORE_ACTIONS[storeStatus]}
          </button>
        </section>
      )}

      {changeStatus.isError && (
        <Notice tone="problem">
          <p>{changeStatus.error.message}</p>
        </Notice>
      )}
      <Link to="/orders">See all your orders</Link>
    </div>
  );
}

function CancelButton({ isPending, onCancel }) {
  const [isAsking, setIsAsking] = useState(false);

  if (!isAsking) {
    return (
      <button type="button" className="button quiet" onClick={() => setIsAsking(true)}>
        Cancel order
      </button>
    );
  }
  return (
    <div role="group" aria-label="Cancel this order?" className={styles.confirm}>
      <p>Cancel this order? It cannot be undone.</p>
      <button type="button" className="button" disabled={isPending} onClick={onCancel}>
        Yes, cancel it
      </button>
      <button type="button" className="button quiet" autoFocus onClick={() => setIsAsking(false)}>
        Keep it
      </button>
    </div>
  );
}
