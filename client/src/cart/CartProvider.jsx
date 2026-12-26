import { useEffect, useMemo, useState } from 'react';
import { createKey } from '../utils/create-key.js';
import { addItem, finishOrder, fitToStock, removeItem, setQuantity } from './cart-changes.js';
import { CartContext } from './cart-context.js';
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
    function change(getChanged) {
      const changedCart = getChanged(loadCart());
      saveCart(changedCart);
      setCart(changedCart);
    }

    return {
      ...cart,
      count: cart.items.reduce((sum, item) => sum + item.quantity, 0),
      quantityOf: (productId) =>
        cart.items.find((item) => item.productId === productId)?.quantity ?? 0,
      add: (productId) => change((saved) => addItem(saved, productId)),
      setQuantity: (productId, quantity) =>
        change((saved) => setQuantity(saved, productId, quantity)),
      remove: (productId) => change((saved) => removeItem(saved, productId)),
      fitToStock: (lines) => change((saved) => fitToStock(saved, lines)),

      /** The key to send with the order: a new one, or that of an earlier try without an answer. */
      startOrder() {
        const openKey = loadCart().orderKey;
        const orderKey = openKey ?? createKey();
        change((saved) => ({ ...saved, orderKey }));
        return { orderKey, isRetry: Boolean(openKey) };
      },
      finishOrder: (orderKey, boughtItems) =>
        change((saved) => finishOrder(saved, orderKey, boughtItems)),
    };
  }, [cart]);

  return <CartContext value={value}>{children}</CartContext>;
}
