import { useEffect, useMemo, useReducer } from 'react';
import { CartContext } from './cart-context.js';
import { cartReducer } from './cart-reducer.js';
import { CART_KEY, loadCart, saveCart } from './cart-storage.js';

export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(cartReducer, undefined, loadCart);

  useEffect(() => saveCart(items), [items]);

  // The browser sends this event when another tab changes the cart.
  useEffect(() => {
    const syncWithOtherTabs = (event) => {
      if (event.key === CART_KEY) dispatch({ type: 'replaced', items: loadCart() });
    };
    window.addEventListener('storage', syncWithOtherTabs);
    return () => window.removeEventListener('storage', syncWithOtherTabs);
  }, []);

  const cart = useMemo(
    () => ({
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      quantityOf: (productId) => items.find((item) => item.productId === productId)?.quantity ?? 0,
      add: (productId) => dispatch({ type: 'added', productId }),
      setQuantity: (productId, quantity) =>
        dispatch({ type: 'quantityChanged', productId, quantity }),
      remove: (productId) => dispatch({ type: 'removed', productId }),
      replace: (newItems) => dispatch({ type: 'replaced', items: newItems }),
      clear: () => dispatch({ type: 'replaced', items: [] }),
    }),
    [items],
  );

  return <CartContext value={cart}>{children}</CartContext>;
}
