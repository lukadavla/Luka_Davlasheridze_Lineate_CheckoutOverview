import { Link } from 'react-router';
import { usePageTitle } from '../utils/use-page-title.js';
import styles from './ErrorPages.module.css';

function MessagePage({ title, message, children }) {
  usePageTitle(title);
  return (
    <div className={styles.page}>
      <h1>{title}</h1>
      <p>{message}</p>
      {children}
    </div>
  );
}

export function NotFoundPage() {
  return (
    <MessagePage
      title="This page does not exist"
      message="The address may be mistyped, or the page has moved."
    >
      <Link to="/" className="button">
        Go to the shop
      </Link>
    </MessagePage>
  );
}

export function OrderNotFoundPage() {
  return (
    <MessagePage
      title="We cannot find this order"
      message="An order opens only in the browser that placed it. Check that you are using the same one."
    >
      <Link to="/orders" className="button">
        See your orders
      </Link>
    </MessagePage>
  );
}

export function CrashPage() {
  return (
    <MessagePage
      title="This page stopped working"
      message="Your cart and your orders are safe. Loading the page again usually helps."
    >
      <button type="button" className="button" onClick={() => window.location.reload()}>
        Load the page again
      </button>
    </MessagePage>
  );
}
