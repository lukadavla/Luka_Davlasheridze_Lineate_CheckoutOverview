# Mini e-commerce checkout

A small stationery store called Triplicate. You browse products, fill a cart, place an order and follow its status. React 19 in the browser, Express 5 and PostgreSQL 17 behind it, plain JavaScript throughout.

It covers every core requirement and every optional one: stock limits, order statuses, concurrent purchases, transactions and server-side prices. [Where to find each one](#requirements).

![The catalog. Each product shows its price and how many are left.](docs/catalog.png)

| Checkout                                                                    | Placed order                                                                  |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ![Checkout with the address form and the order summary.](docs/checkout.png) | ![A placed order with its number, items, address and status.](docs/order.png) |

## Run it

### With Docker

One command starts the database and the store:

```bash
docker compose up --build
```

Open http://localhost:8080. The first start creates the tables and adds 12 products.

Ctrl+C stops the store and keeps its data. To delete the data as well:

```bash
docker compose down -v
```

### For development

You need Node.js 22.18 or newer. Docker runs only the database here.

```bash
npm install
npm run db:up
npm run db:setup
npm run dev
```

Open http://localhost:5173. The API restarts and the page updates when you change a file.

**Without Docker:** create an empty Postgres database, copy `.env.example` to `.env`, set `DATABASE_URL` there and skip `npm run db:up`. The database user needs permission to create databases, because the tests make one for themselves.

**If a port is taken:** the API uses 3000 in development, change `PORT` in `.env`. In `docker-compose.yml` the left number of each port pair is yours to change: 8080 for the store, 5433 for Postgres. After changing 5433, change it in `DATABASE_URL` too.

### All commands

| Command                           | What it does                                                  |
| --------------------------------- | ------------------------------------------------------------- |
| `npm run dev`                     | Starts the API and the storefront, both reload on changes     |
| `npm test`                        | Runs all tests                                                |
| `npm run lint`, `npm run format`  | Checks the code with ESLint, formats it with Prettier         |
| `npm run build`, then `npm start` | Builds the storefront and serves it from the API on port 3000 |
| `npm run db:up`                   | Starts Postgres in Docker                                     |
| `npm run db:setup`                | Runs the migrations and adds the products. Safe to run again  |
| `npm run db:reset`                | Drops all tables, creates them again and adds the products    |

## Deploy to Render

[`render.yaml`](render.yaml) sets up a public demo: the store and a Postgres 17 database, both on free plans.

1. Open [the Blueprint page](https://dashboard.render.com/blueprint/new?repo=https%3A%2F%2Fgithub.com%2Flukadavla%2FLuka_Davlasheridze_Lineate_CheckoutOverview), sign in and give Render access to the repository.
2. Check the two resources and their cost, then apply.
3. When the deploy is live, open the service address and place an order.

Free services sleep when idle, so the first visit after a pause is slow. Free databases expire, so check the date in the Render dashboard.

`TRUST_PROXY` is the number of proxies Render puts in front of the app. It starts at 1. If visitors hit the order limit together, raise it, and never above the real number, because a visitor could then fake their address.

For a real store, remove `DEMO_STORE_CONTROLS`, set `STAFF_TOKEN` and add a payment step.

## Tests

```bash
npm test
```

The database has to be running (`npm run db:up`).

- **Server tests** (`npm run test:server`) send HTTP requests to the API with a real Postgres behind it. They use their own database, `checkout_test`, so your data stays as it is.
- **Client tests** (`npm run test:client`) open the whole storefront and use it like a customer: click, type, read the screen. A fake API answers.

Start with [`server/test/concurrency.test.js`](server/test/concurrency.test.js). It sends 20 buyers after 5 units at the same moment, and exactly 5 of them get one. In the storefront, [`checkout.test.jsx`](client/test/checkout.test.jsx) loses the server's answer, reloads the page and opens a second tab, and there is still only one order.

For every push to `main` and every pull request, GitHub Actions runs lint and all tests on Node 22 and 24 and starts the Docker setup from scratch.

## Requirements

| Core                                         | Code                                                                                                                | Tests                                                                                                                  |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Browse a product catalog                     | [`CatalogPage.jsx`](client/src/pages/CatalogPage.jsx), [`products/`](server/src/products)                           | [`catalog.test.jsx`](client/test/catalog.test.jsx), [`catalog-and-cart.test.js`](server/test/catalog-and-cart.test.js) |
| Add and remove items from a shopping cart    | [`cart-changes.js`](client/src/cart/cart-changes.js), [`CartPage.jsx`](client/src/pages/CartPage.jsx)               | [`cart-changes.test.js`](client/test/cart-changes.test.js), [`cart.test.jsx`](client/test/cart.test.jsx)               |
| Update item quantities                       | [`QuantityStepper.jsx`](client/src/components/QuantityStepper.jsx)                                                  | [`cart.test.jsx`](client/test/cart.test.jsx)                                                                           |
| Calculate the subtotal and total             | [`totals.js`](server/src/cart/totals.js)                                                                            | [`totals.test.js`](server/test/totals.test.js)                                                                         |
| Create an order                              | [`orders.service.js`](server/src/orders/orders.service.js), [`CheckoutPage.jsx`](client/src/pages/CheckoutPage.jsx) | [`orders.test.js`](server/test/orders.test.js), [`checkout.test.jsx`](client/test/checkout.test.jsx)                   |
| Persist orders and order items in a database | [`migrations/`](server/migrations), [`orders.repository.js`](server/src/orders/orders.repository.js)                | [`orders.test.js`](server/test/orders.test.js)                                                                         |

| Optional                                                    | Code                                                                                                                                               | Tests                                                                                                        |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Handle inventory availability                               | [`quote.js`](server/src/cart/quote.js), [`StockNotice.jsx`](client/src/components/StockNotice.jsx)                                                 | [`quote.test.js`](server/test/quote.test.js), [`cart.test.jsx`](client/test/cart.test.jsx)                   |
| Prevent users from purchasing more items than are available | [`orders.service.js`](server/src/orders/orders.service.js), `stock >= 0` check in the [table](server/migrations/20261226100000_create_products.js) | [`orders.test.js`](server/test/orders.test.js)                                                               |
| Implement order statuses                                    | [`order-status.js`](server/src/orders/order-status.js), [`OrderPage.jsx`](client/src/pages/OrderPage.jsx)                                          | [`order-status.test.js`](server/test/order-status.test.js), [`orders.test.jsx`](client/test/orders.test.jsx) |
| Handle concurrent purchases                                 | `findProductsForUpdate` in [`products.repository.js`](server/src/products/products.repository.js)                                                  | [`concurrency.test.js`](server/test/concurrency.test.js)                                                     |
| Use database transactions appropriately                     | `placeOrder` and `changeStatus` in [`orders.service.js`](server/src/orders/orders.service.js)                                                      | [`orders.test.js`](server/test/orders.test.js), [`concurrency.test.js`](server/test/concurrency.test.js)     |
| Calculate and validate prices on the server                 | [`quote.js`](server/src/cart/quote.js), [`cart.schema.js`](server/src/cart/cart.schema.js)                                                         | [`orders.test.js`](server/test/orders.test.js)                                                               |

## How an order is placed

The browser sends product ids, quantities, the address, the total it showed and a random key for this order. If it sends a price, the server drops it.

The server then does five things in one transaction:

1. **Looks for an order with the same key.** A double click, or a retry after a lost connection, gets the first order back instead of buying twice. Requests with the same key run one after the other, so this also works when they arrive together.
2. **Locks the products** with `SELECT ... FOR UPDATE`. Another order for the same product waits here until this one is done. Rows are always locked in id order, so two carts with the same products cannot block each other forever.
3. **Prices the cart from the database and checks the stock.** The cart page gets its prices and totals from the same function.
4. **Compares the result with the total the customer saw.** If a price changed in between, the order is refused and the page shows the new total.
5. **Reduces the stock and saves the order with its items.** If anything fails, nothing is saved.

The browser keeps the key with the cart until the server has confirmed or refused the order. So the next try carries the same key even after a reload, from another tab or with a changed cart. When the order comes back, only what is in it leaves the cart.

## Order statuses

```mermaid
stateDiagram-v2
    direction LR
    [*] --> pending
    pending --> paid
    paid --> shipped
    shipped --> delivered
    pending --> cancelled
    paid --> cancelled
```

Guests can only cancel. Other changes need the staff token (`STAFF_TOKEN`), or `DEMO_STORE_CONTROLS=true`, which the Docker setup and development use. An order that stays unpaid for 30 minutes is cancelled.

Cancelling puts the items back in stock, and only once, even if the request arrives five times. An order that has shipped can no longer be cancelled.

The store has no logins, so in the demo the order page has a "Store side" box that stands in for the staff's screen. Use it to mark an order as paid, shipped and delivered.

## API

| Request                        | What it does                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `GET /api/products`            | Lists the products with price and stock                                              |
| `POST /api/cart/quote`         | Prices a cart and marks the items that are short. Saves nothing                      |
| `POST /api/orders`             | Places an order. Needs an `Idempotency-Key` header. Answers 201, or 200 for a repeat |
| `GET /api/orders`              | Lists the last 50 orders placed in this browser                                      |
| `GET /api/orders/:id`          | Returns one order with its items                                                     |
| `PATCH /api/orders/:id/status` | Moves an order to another status, for example `{ "status": "paid" }`                 |

Try it with the Docker setup running:

```bash
curl http://localhost:8080/api/cart/quote \
  -H "Content-Type: application/json" \
  -d '{"items":[{"productId":1,"quantity":2}]}'
```

Orders belong to a guest cookie. To place and read them with curl, add `-c cookies.txt -b cookies.txt` to every call. Without it each call comes from a new guest.

Every error has the same shape. This one is for 5 lamps when 3 are left:

```json
{
  "error": {
    "code": "ITEMS_UNAVAILABLE",
    "message": "Some items are not available in the quantity you asked for.",
    "details": [
      {
        "productId": 10,
        "name": "Task Lamp",
        "requested": 5,
        "available": 3,
        "problem": "NOT_ENOUGH_STOCK"
      }
    ]
  }
}
```

| Status | Codes                                                       |
| ------ | ----------------------------------------------------------- |
| 400    | `VALIDATION_ERROR` (lists every wrong field), `BAD_REQUEST` |
| 403    | `FORBIDDEN`                                                 |
| 404    | `NOT_FOUND`                                                 |
| 409    | `ITEMS_UNAVAILABLE`, `TOTAL_CHANGED`, `STATUS_NOT_ALLOWED`  |
| 422    | `IDEMPOTENCY_KEY_REUSED`                                    |
| 429    | `TOO_MANY_REQUESTS`                                         |
| 500    | `INTERNAL_ERROR`                                            |

## Database

```mermaid
erDiagram
    orders ||--|{ order_items : has
    products ||--o{ order_items : "is sold in"
    products {
        integer id PK
        text slug UK
        text name
        text description
        text category
        text image_url
        integer price_cents
        integer stock "never below 0"
    }
    orders {
        uuid id PK
        integer number UK "for people, from 1001"
        uuid guest_id
        text idempotency_key "unique per guest"
        text status
        text customer_name
        text customer_email
        text address "and city, postal_code, country"
        integer subtotal_cents
        integer shipping_cents
        integer tax_cents
        integer total_cents "must add up"
    }
    order_items {
        integer id PK
        uuid order_id FK
        integer product_id FK
        text product_name "copied"
        integer unit_price_cents "copied"
        integer quantity
        integer line_total_cents "computed by Postgres"
    }
```

The migrations are in [`server/migrations`](server/migrations), the products in [`server/seeds`](server/seeds).

## Project structure

```
server/
  migrations/    tables and their constraints
  seeds/         the 12 products
  src/
    products/    catalog and stock
    cart/        totals and quotes
    orders/      placing orders, status rules
    http/        errors, validation, guest cookie
  test/
client/
  src/
    api/         requests to the server
    cart/        cart state, saved in the browser
    components/
    pages/
  test/
```

## Decisions

- **Row locks.** After the lock, the stock cannot change until the order is saved, so the code reads top to bottom without retries. The cost: orders for the same product run one after another.
- **A cart reserves nothing.** Two people can have the last mug in their carts. The first to order gets it, the other sees that it is sold out and fixes the cart in one click. Reservations would need a time limit and a job that releases them.
- **The cart lives in the browser** as product ids and quantities, without prices. It survives a reload. Every change starts from the saved cart, so two tabs cannot overwrite each other. Moving it between devices would need accounts.
- **Two kinds of state in the browser.** TanStack Query holds what comes from the server (products, totals, orders) and refreshes it after every order. The browser itself owns only the cart and what is typed into the address form.
- **Guests have no login.** Each browser gets a random id in an httpOnly cookie, and orders belong to that id. The order of another guest answers 404, as if it did not exist.
- **Money is whole cents.** In JavaScript `0.1 + 0.2` is not `0.3`, while integers add up exactly. Only the tax is rounded, to the nearest cent.
- **Order items copy the product name and price.** A new price tomorrow leaves yesterday's orders as they were.
- **Keyboard and small screens count.** Every step from the catalog to a placed order works without a mouse, and the layout fits screens from 320 px wide.
- **Knex and no ORM.** Locks, transactions and constraints stay visible in the code.

## Assumptions and limits

- Shipping costs $5.99 and is free from $75. Tax is 8%. All three are constants at the top of [`totals.js`](server/src/cart/totals.js).
- There is no payment. "Mark as paid" stands in for the answer of a payment provider.
- A pending order holds its stock for 30 minutes, then it is cancelled.
- One order takes at most 20 of a product, and one address can send 20 order requests in 10 minutes. The limit is counted in memory, per server.
- A repeated key with the same cart and address returns the first order. With other details it is refused, and the storefront shows the first order and says so.
- The catalog loads in one request, which is right for 12 products. Thousands would need pages and search.
