import { useCart } from '../cart/cart-context.js';
import { describeProblem, fitToStock } from '../cart/stock-problems.js';
import { Notice } from './Notice.jsx';

/** Lists what cannot be ordered and offers to fix the cart in one step. */
export function StockNotice({ lines }) {
  const cart = useCart();

  return (
    <Notice tone="problem">
      <p>
        <strong>Some items are not available in the quantity you want.</strong>
      </p>
      <ul>
        {lines
          .filter((line) => line.problem)
          .map((line) => (
            <li key={line.productId}>
              {line.name}: {describeProblem(line).toLowerCase()}, you have {line.quantity} in your
              cart
            </li>
          ))}
      </ul>
      <button type="button" className="button" onClick={() => cart.replace(fitToStock(lines))}>
        Change my cart to what is in stock
      </button>
    </Notice>
  );
}
