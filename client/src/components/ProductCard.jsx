import { MAX_QUANTITY } from '../cart/cart-changes.js';
import { useCart } from '../cart/cart-context.js';
import { formatMoney } from '../utils/format.js';
import styles from './ProductCard.module.css';

export function ProductCard({ product }) {
  const { id, name, description, imageUrl, priceCents, stock } = product;
  const cart = useCart();
  const inCart = cart.quantityOf(id);
  const canAdd = inCart < Math.min(stock, MAX_QUANTITY);

  return (
    <li className={styles.card}>
      <div className={styles.picture}>
        <img src={imageUrl} alt="" width="320" height="240" loading="lazy" />
      </div>
      <div className={styles.title}>
        <h2>{name}</h2>
        <p className={styles.price}>{formatMoney(priceCents)}</p>
      </div>
      <p className={styles.description}>{description}</p>
      <div className={styles.footer}>
        <p className={stock <= 5 ? styles.lowStock : undefined}>{describeStock(stock)}</p>
        <button
          type="button"
          className={`button quiet ${inCart > 0 ? styles.inCart : ''}`}
          disabled={!canAdd}
          onClick={() => cart.add(id)}
        >
          {getButtonText(stock, inCart)} <span className="visually-hidden">{name}</span>
        </button>
      </div>
    </li>
  );
}

function describeStock(stock) {
  if (stock === 0) return 'Sold out';
  if (stock === 1) return 'Last one';
  return stock <= 5 ? `${stock} left` : 'In stock';
}

function getButtonText(stock, inCart) {
  if (stock === 0) return 'Not available';
  if (inCart === 0) return 'Add to cart';
  if (inCart < Math.min(stock, MAX_QUANTITY)) return `Add another (${inCart} in cart)`;
  if (inCart < stock) return `Limit of ${MAX_QUANTITY} in your cart`;
  return stock === 1 ? 'In your cart' : `All ${stock} in your cart`;
}
