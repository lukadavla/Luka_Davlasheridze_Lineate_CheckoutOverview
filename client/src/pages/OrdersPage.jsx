import { Link } from 'react-router';
import { useOrders } from '../api/queries.js';
import { Loaded } from '../components/Loaded.jsx';
import { StatusStamp } from '../components/StatusStamp.jsx';
import { formatCount, formatDateTime, formatMoney } from '../utils/format.js';
import { usePageTitle } from '../utils/use-page-title.js';
import styles from './OrdersPage.module.css';

export function OrdersPage() {
  usePageTitle('Orders');
  const orders = useOrders();

  return (
    <>
      <h1 className={styles.heading}>Your orders</h1>
      <Loaded query={orders} placeholder={<p role="status">Loading your orders</p>}>
        {(data) => (data.length === 0 ? <NoOrders /> : <OrderList orders={data} />)}
      </Loaded>
    </>
  );
}

function NoOrders() {
  return (
    <div className={styles.empty}>
      <p>Orders you place in this browser are listed here.</p>
      <Link to="/" className="button">
        Go to the shop
      </Link>
    </div>
  );
}

function OrderList({ orders }) {
  return (
    <ul className={styles.list}>
      {orders.map((order) => (
        <li key={order.id}>
          <Link to={`/orders/${order.id}`} className={styles.order}>
            <span className={styles.number}>No. {order.number}</span>
            <span className={styles.date}>{formatDateTime(order.createdAt)}</span>
            <span className={styles.count}>{formatCount(order.itemCount, 'item')}</span>
            <span className={styles.total}>{formatMoney(order.totalCents)}</span>
            <span className={styles.stamp}>
              <StatusStamp status={order.status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
