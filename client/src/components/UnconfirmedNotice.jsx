import { useIsPlacingOrder } from '../api/queries.js';
import { useCart } from '../cart/cart-context.js';
import { Notice } from './Notice.jsx';

/**
 * Appears when an order was sent and no answer came: the connection broke, the server failed, or
 * the page was closed too early.
 */
export function UnconfirmedNotice() {
  const { orderKey } = useCart();
  const isPlacing = useIsPlacingOrder();
  if (!orderKey || isPlacing) return null;

  return (
    <Notice tone="problem">
      <p>
        The store did not confirm your order. You can safely place it again: it will not be created
        twice.
      </p>
    </Notice>
  );
}
