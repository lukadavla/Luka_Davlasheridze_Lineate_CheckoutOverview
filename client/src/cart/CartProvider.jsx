import { useEffect, useMemo, useState } from 'react';
import { createKey } from '../utils/create-key.js';
import { CartContext } from './cart-context.js';
import { cartReducer } from './cart-reducer.js';
import { CART_KEY, loadCart, saveCart } from './cart-storage.js';

export function CartProvider({ children }) {
  const [cart, setCart] = useState(loadCart);

  // The browser sends this event when another tab changes the cart.
  useEffect(() => {
    const syncWithOtherTabs = (event) => {
      if (event.key === CART_KEY) setCart(loadCart());
    };
    window.addEventListener('storage', syncWithOtherTabs);
    return () => window.removeEventListener('storage', syncWithOtherTabs);
  }, []);

  const value = useMemo(() => {
    // Starts from the saved cart, not from the one on screen: another tab may have just changed it.
    function change(action) {
      const changedCart = cartReducer(loadCart(), action);
      saveCart(changedCart);
      setCart(changedCart);
    }

    return {
      ...cart,
      count: cart.items.reduce((sum, item) => sum + item.quantity, 0),
      quantityOf: (productId) =>
        cart.items.find((item) => item.productId === productId)?.quantity ?? 0,
      add: (productId) => change({ type: 'added', productId }),
      setQuantity: (productId, quantity) =>
        change({ type: 'quantityChanged', productId, quantity }),
      remove: (productId) => change({ type: 'removed', productId }),
      fitToStock: (lines) => change({ type: 'fittedToStock', lines }),
      /** Returns the key to send with the order. It stays the same until orderAnswered is called. */
      startOrder() {
        const orderKey = loadCart().orderKey ?? createKey();
        change({ type: 'orderStarted', orderKey });
        return orderKey;
      },
      orderAnswered: (orderKey, orderedItems) =>
        change({ type: 'orderAnswered', orderKey, orderedItems }),
    };
  }, [cart]);

  return <CartContext value={value}>{children}</CartContext>;
}
