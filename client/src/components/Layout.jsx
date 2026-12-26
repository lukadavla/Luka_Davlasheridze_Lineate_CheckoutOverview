import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { useCart } from '../cart/cart-context.js';
import { formatCount } from '../utils/format.js';
import styles from './Layout.module.css';

export function Layout() {
  const cart = useCart();
  const main = useFocusOnNewPage();

  return (
    <>
      <a href="#main" className={styles.skipLink}>
        Skip to content
      </a>

      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.brand}>
            <img src="/favicon.svg" alt="" width="32" height="32" />
            Triplicate
          </Link>
          <nav aria-label="Main" className={styles.nav}>
            <NavLink to="/" end>
              Shop
            </NavLink>
            <NavLink to="/orders">Orders</NavLink>
            <NavLink to="/cart">
              Cart <span className={styles.count}>{cart.count}</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <p role="status" className="visually-hidden">
        {formatCount(cart.count, 'item')} in your cart
      </p>

      <main id="main" ref={main} tabIndex={-1} className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        <p>Triplicate is a demo store. Nothing is charged and nothing is shipped.</p>
      </footer>
      <ScrollRestoration />
    </>
  );
}

/** Moves keyboard and screen reader users to the new page, the way a full page load would. */
function useFocusOnNewPage() {
  const { pathname } = useLocation();
  const element = useRef(null);
  const lastPathname = useRef(pathname);

  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    element.current.focus({ preventScroll: true });
  }, [pathname]);

  return element;
}
