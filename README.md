# Blue Tea

Blue Tea is a full-stack website for a café and its online tea and coffee shop. Guests can explore the menu, book a table, and shop for products. Customers can track orders and reservations from their account, and staff can manage the café and shop from a dedicated admin dashboard.

## Screenshots

### Home

![Blue Tea homepage in dark mode with falling snow and a decorated Christmas tree beside the chalkboard](docs/images/home-current-winter.jpg)

![Café menu in dark mode with the selected category highlighted in green](docs/images/menu-current.jpg)

![Interactive tea guide with flavor and caffeine filters above the shop shelf](docs/images/tea-guide-current.jpg)

![Behind the counter at Blue Tea with falling snow and winter decorations](docs/images/home-counter-snow.jpg)

![Table reservation form and opening hours in light mode](docs/images/reservation-current.jpg)

![Weekly specials with illustrated teapot and coffee cup, discounts and copyable codes](docs/images/weekly-offers.jpg)

![Five customer reviews displayed as handwritten café notes around the average rating](docs/images/customer-notes.jpg)

<details>
<summary>Shop, journal, about, and contact</summary>

![Shop catalog with product filters](docs/images/shop-current.jpg)

![Product detail with pack sizes and add-to-cart controls](docs/images/product-current.jpg)

![Journal listing](docs/images/journal-current.jpg)

![About page with the café story and team](docs/images/about-current.jpg)

![Contact page](docs/images/contact-current.jpg)

</details>

<details>
<summary>Customer and admin dashboards</summary>

![Customer account dashboard in light mode](docs/images/account-current.jpg)

![Admin dashboard in dark mode](docs/images/admin-current.jpg)

</details>

## Features

- **Café** — browse the digital menu, find teas by flavor and caffeine level, and request a table during opening hours.
- **Shop and journal** — filter the catalog, save favorites, read articles, and leave product reviews.
- **Checkout** — place orders with discount codes, pay through ZarinPal, and apply available wallet credit to part or all of the total.
- **Customer account** — sign in by SMS, manage profile details, track orders and bookings, and use support tickets and notifications.
- **Admin panel** — manage the menu, catalog, articles, reviews, reservations, orders, users, support tickets, and notifications.
- **Storefront themes** — switch between light and dark mode and turn on seasonal snow and winter imagery.

## Tech stack

- `client/` — Next.js, React, TypeScript, Tailwind CSS, and TanStack Query.
- `server/` — Node.js, Express, TypeScript, MongoDB with Mongoose, and Redis.

## Local setup

1. Start MongoDB and Redis. Use Node.js 22 or later and npm.
2. In `server/`, copy `.env.example` to `.env`, replace the token secrets, and run `npm ci` followed by `npm run dev`.
3. In `client/`, copy `.env.example` to `.env.local` and run `npm ci` followed by `npm run dev`.
4. Open http://localhost:3000. The API health endpoint is http://localhost:4000/api/health.

Phone sign-in requires IPPanel credentials and Redis. Checkout transactions require a MongoDB replica set. To enable online payments, set `ZARINPAL_MERCHANT_ID`, `ZARINPAL_RIALS_PER_USD`, and `ZARINPAL_CALLBACK_URL`. The sample configuration uses ZarinPal's sandbox. See the [backend guide](server/README.md) for server setup.

## Checks

- In `client/`, run `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
- In `server/`, run `npm run typecheck` and `npm run build`.
- In `server/`, run `node --import tsx --test tests/order-checkout.test.ts` with a local MongoDB replica set and Redis. The tests simulate the SMS and payment providers.

Set `NEXT_PUBLIC_API_URL` to the deployed API base URL, including `/api`, and `NEXT_PUBLIC_SITE_URL` to the public frontend URL. Set the backend `CLIENT_URL` to the frontend origin. Image requests under `/uploads/` are forwarded to the API origin. Use the same IANA time zone for `RESERVATION_TIME_ZONE` on the server and `NEXT_PUBLIC_RESERVATION_TIME_ZONE` on the client.

For the deployed Blue Tea site, set `ZARINPAL_CALLBACK_URL=https://blue-tea-pi.vercel.app/api/orders/verify` and `CLIENT_URL=https://blue-tea-pi.vercel.app` on the backend host. The Vercel frontend forwards the callback to the backend, which verifies the payment and redirects to `/checkout/result`. For local development, keep the localhost values from `server/.env.example` in `server/.env`.
