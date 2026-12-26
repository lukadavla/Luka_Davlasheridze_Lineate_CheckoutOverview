import { Link, useSearchParams } from 'react-router';
import { useProducts } from '../api/queries.js';
import { Loaded } from '../components/Loaded.jsx';
import { ProductCard } from '../components/ProductCard.jsx';
import { usePageTitle } from '../utils/use-page-title.js';
import styles from './CatalogPage.module.css';

export function CatalogPage() {
  usePageTitle('Shop');
  const products = useProducts();

  return (
    <>
      <div className={styles.intro}>
        <h1>Good things for your desk</h1>
        <p>If a card says 3 left, there are 3 left. We check again when you order.</p>
      </div>
      <Loaded query={products} placeholder={<CatalogPlaceholder />}>
        {(data) => <Catalog products={data} />}
      </Loaded>
    </>
  );
}

function Catalog({ products }) {
  // The filter lives in the address, so it survives a reload and can be shared as a link.
  const [searchParams] = useSearchParams();
  const selected = searchParams.get('category');
  const categories = [...new Set(products.map((product) => product.category))];
  const visible = selected ? products.filter((product) => product.category === selected) : products;

  return (
    <>
      <nav aria-label="Categories">
        <ul className={styles.categories}>
          <li>
            <Link to="/" preventScrollReset aria-current={!selected}>
              Everything
            </Link>
          </li>
          {categories.map((category) => (
            <li key={category}>
              <Link
                to={`/?category=${encodeURIComponent(category)}`}
                preventScrollReset
                aria-current={category === selected}
              >
                {category}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {visible.length === 0 ? (
        <p>There is nothing in this category.</p>
      ) : (
        <ul className={styles.grid}>
          {visible.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ul>
      )}
    </>
  );
}

function CatalogPlaceholder() {
  return (
    <div role="status">
      <p className="visually-hidden">Loading products</p>
      <div className={`${styles.grid} ${styles.placeholder}`} aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} />
        ))}
      </div>
    </div>
  );
}
