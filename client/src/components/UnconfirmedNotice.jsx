import { Notice } from './Notice.jsx';

/** For a cart that was sent as an order and got no answer: no connection, or an error on our side. */
export function UnconfirmedNotice() {
  return (
    <Notice tone="problem">
      <p>
        The store did not confirm your order. You can safely place it again: it will not be created
        twice.
      </p>
    </Notice>
  );
}
