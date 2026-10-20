# Piki E2E tests

## Admin performance regression tests

Run `npm run test:admin` to check metrics date boundaries, city filtering,
pagination beyond 1,000 orders, query failures, and parallel order/rider loading.
These tests use controlled data and make no requests to production.

Playwright suite covering the critical happy paths.

## Running

By default the suite targets production (`https://www.piki.ar`):

```bash
npm run test:e2e
```

To run against a local dev server:

```bash
npm run dev
# in another shell
PLAYWRIGHT_BASE_URL=http://localhost:3000 npm run test:e2e
```

First time only:

```bash
npx playwright install chromium
```

## What's covered

| File | Scenario |
| --- | --- |
| `signup.spec.ts` | `/registro` cliente signup → "Revisá tu email" screen |
| `customer-flow.spec.ts` | demo-customer login → home grid → comercio → product list → add to cart → checkout |
| `owner-and-rider.spec.ts` | demo-owner lands in `/admin`; demo-rider lands in `/rider` |

## Demo accounts

The non-signup tests assume three seeded users exist in the target Supabase
project:

| Email | Password | Role |
| --- | --- | --- |
| `demo-customer@piki.local` | `demo1234` | customer |
| `demo-owner@piki.local` | `demo1234` | business |
| `demo-rider@piki.local` | `demo1234` | rider |

If these don't exist yet, seed them via the Supabase Auth admin UI or with an
SQL helper before running the suite.

## Useful flags

```bash
# Run a single file
npm run test:e2e -- tests/signup.spec.ts

# Headed (visible) browser
npm run test:e2e -- --headed

# UI mode for debugging
npx playwright test --ui

# Trace viewer after a failed run
npx playwright show-trace test-results/<failed-test>/trace.zip
```

## UX regression tests

Run `node --test tests/ux-regressions.mjs` for preparation-time sorting,
closed-product detail, expiring checkout drafts, shared contact validation,
payment retry after a failed preference request and reload, and tracking
refresh lifecycle. These tests use controlled data and do not create real
orders or payments.
