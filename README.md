# Origen

English | [Español](README_ES.md)

[![CI](https://github.com/yxd99/origen-checkout/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/yxd99/origen-checkout/actions/workflows/ci.yml)
[![API coverage: 99%](https://img.shields.io/badge/API%20coverage-99%25-brightgreen)](#tests)
[![web coverage: 99%](https://img.shields.io/badge/web%20coverage-99%25-brightgreen)](#tests)

![Node.js 26](https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20232A?logo=react)
![NestJS 12](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![PostgreSQL 18](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![AWS CDK](https://img.shields.io/badge/AWS-CDK-232F3E)

An online store for specialty coffee and brewing gear, with a card checkout. Customers pick a product, pay with a test card, and see the result along with the updated stock.

|                    |                                            |
| ------------------ | ------------------------------------------ |
| Store              | https://origen.yesidhernandez.dev          |
| API                | https://origen-api.yesidhernandez.dev/api  |
| API docs (Swagger) | https://origen-api.yesidhernandez.dev/docs |

Payments run against the gateway's sandbox, so no real money moves.

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/architecture-dark.png">
  <img src="docs/architecture.png" alt="The browser loads the React app from CloudFront and S3, and calls the API through a second CloudFront distribution. The API runs in Docker on EC2 in a private subnet, stores data in RDS PostgreSQL in isolated subnets, and reaches the payment gateway through a NAT instance. The card number goes from the browser straight to the gateway. The browser and the API send errors and traces to Sentry. GitHub Actions signs in with OIDC to an IAM deploy role, which assumes the CDK roles to deploy through CloudFormation." width="100%">
</picture>

| Workspace         | What it holds                                                           |
| ----------------- | ----------------------------------------------------------------------- |
| `apps/web`        | React 19 single-page app with Redux Toolkit, Vite and Tailwind CSS      |
| `apps/api`        | NestJS 12 API with Prisma 7 and PostgreSQL 18                           |
| `apps/infra`      | AWS infrastructure, defined with CDK                                    |
| `packages/shared` | Validation schemas, pricing, card rules and locations used by both apps |

The API follows a hexagonal architecture. In each module, `domain` holds the rules and ports, `application` the use cases, and `infrastructure` the adapters for HTTP, the database and the gateway. Use cases return a `Result` instead of throwing, so every expected error is part of the type and is turned into an HTTP response in one place.

## How a payment works

1. The customer fills in contact, delivery and card details, then reviews the order.
2. The browser sends the card to the gateway and receives a token. The card number and CVC never reach this API.
3. The API reserves the stock and creates a `PENDING` transaction, its customer and its delivery in a single database transaction.
4. The API charges the token through the gateway and stores the result.
5. If the payment is approved, the delivery is assigned. If it is not, the stock goes back on sale.

The final status can arrive in three ways: when the customer checks the transaction, through a signed webhook, or from a job that reviews pending payments every minute. All three share the same rules, so a payment is settled only once.

## Data model

```mermaid
erDiagram
  products ||--|{ product_variants : has
  products ||--o{ transactions : "sold in"
  product_variants ||--o{ transactions : "sold in"
  customers ||--o{ transactions : makes
  transactions ||--o| deliveries : ships
  fortunes |o--o{ transactions : "comes with"

  products {
    uuid id PK
    string slug UK
    string name
    string description
    string image_url
    char currency
  }
  product_variants {
    uuid id PK
    uuid product_id FK
    string sku UK
    json options
    int price_in_cents
    int stock
  }
  customers {
    uuid id PK
    string email UK
    string full_name
    string phone_number
  }
  transactions {
    uuid id PK
    string reference UK
    string idempotency_key UK
    uuid product_id FK
    uuid variant_id FK
    uuid customer_id FK
    uuid fortune_id FK
    int quantity
    int product_amount_in_cents
    int base_fee_in_cents
    int delivery_fee_in_cents
    int total_in_cents
    enum status
    string gateway_transaction_id UK
    string card_brand
    char card_last_four
  }
  deliveries {
    uuid id PK
    uuid transaction_id FK
    string recipient_name
    string address_line_1
    char municipality_code
    string city
    string region
    enum status
  }
  fortunes {
    uuid id PK
    string message UK
    boolean active
  }
```

- **Transaction status:** `PENDING`, `APPROVED`, `DECLINED`, `VOIDED` or `ERROR`.
- **Delivery status:** `PENDING`, `ASSIGNED` or `CANCELLED`.
- **Amounts** are stored as whole cents. The product name and prices are copied into the transaction, so later catalog changes do not alter past purchases.
- **Stock** cannot go below zero: the update only runs if there is enough, and the database enforces it too.

## API

| Method | Path                     | Purpose                                                    |
| ------ | ------------------------ | ---------------------------------------------------------- |
| `GET`  | `/api/products`          | List products with their variants and stock                |
| `GET`  | `/api/products/:id`      | Get one product                                            |
| `GET`  | `/api/checkout/config`   | Get the fees and what the browser needs to tokenize a card |
| `POST` | `/api/transactions`      | Create a transaction and charge it                         |
| `GET`  | `/api/transactions/:id`  | Get a transaction. Requires its `X-Transaction-Token`      |
| `POST` | `/api/webhooks/payments` | Receive signed payment events from the gateway             |
| `GET`  | `/api/health`            | Health check                                               |

Business errors include a stable `code`, such as `INSUFFICIENT_STOCK`. Request and response details are in [Swagger](https://origen-api.yesidhernandez.dev/docs).

## Security

- **Card data:** it is never stored or logged, and never sent to this API. Only the brand and the last four digits are kept.
- **Access to purchases:** creating a transaction returns a token that is required to read it. Without it the API answers `404`, so knowing an id is not enough.
- **Repeated payments:** each attempt carries an `Idempotency-Key`. Retrying or refreshing returns the same transaction instead of charging again.
- **Lost responses:** if the gateway does not answer, the transaction stays `PENDING` and is checked again later, instead of being marked as failed.
- **Webhooks:** the signature, amount and currency are checked before anything changes.
- **HTTP:** HTTPS only, security headers, a strict Content Security Policy, a CORS allowlist and a rate limit per client.
- **Network:** the API has no public address and only accepts traffic from CloudFront. The database only accepts the API, over verified TLS.
- **Secrets:** they live encrypted in AWS Systems Manager Parameter Store. GitHub deploys with temporary credentials.

### Simulated session

The store has no sign-in, so each purchase is tied to the browser that made it:

1. When a transaction is created, the API returns an `accessToken`, an HMAC of the transaction id signed with a secret only the server knows.
2. The browser keeps it in `localStorage` and sends it in the `X-Transaction-Token` header to read that purchase.
3. In a private window or another browser the token is missing, so **My purchases** is empty and the link to a purchase shows "No encontramos este pago" (payment not found). This is expected.

The token opens a single purchase and does not identify a person. A store with accounts would replace it with real authentication.

## Observability

The API and the web report to [Sentry](https://sentry.io), each to its own project, with the same environment and release (the deployed commit).

- **Errors:** unexpected API failures, database and gateway outages, rendering errors, and requests that never reach the API. Expected errors, such as a declined card, are not reported.
- **Traces:** the browser starts a trace and the API continues it, so one view goes from the page to the SQL query. In production, 10% of the visits are traced.
- **Logs:** the API logs go to CloudWatch and Sentry. Each request has an `X-Request-Id`, which is also a tag on its errors.
- **Privacy:** headers, cookies, request bodies, query parameters and local variables are never sent. Tests check that card data and tokens stay out.

Monitoring is off when the DSN is empty. Set `SENTRY_DSN` in the API, `VITE_SENTRY_DSN` in the web, and `API_SENTRY_DSN` and `WEB_SENTRY_DSN` for the deployment.

## Tests

| Workspace         | Tests | Statements | Branches | Functions |  Lines |
| ----------------- | ----: | ---------: | -------: | --------: | -----: |
| `apps/api`        |   158 |     98.43% |   94.53% |    98.30% | 99.12% |
| `apps/web`        |   134 |     99.49% |   96.41% |    96.42% | 99.49% |
| `packages/shared` |    61 |     95.08% |     100% |      100% |   100% |
| `apps/infra`      |    35 |     90.00% |     100% |    86.95% | 89.53% |

All of them use Jest, and the build fails if coverage drops below 80%. Run them with `pnpm test:cov`.

## Run it locally

You need Node.js 26, pnpm 10, Docker and sandbox keys for the payment gateway.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

In `apps/api/.env`, set the `GATEWAY_*` values and a `TRANSACTION_ACCESS_SECRET` of at least 32 characters. `openssl rand -hex 32` creates one. Then:

```bash
docker compose up -d db
pnpm build
pnpm --filter @repo/api db:migrate
pnpm --filter @repo/api db:seed
pnpm dev
```

The store opens at http://localhost:5173 and Swagger at http://localhost:3000/docs.

## Deployment

`main` only accepts signed commits that arrive through a pull request with every check passing: format, lint, types, tests and build. Deploying is a separate, manual step: the **Deploy** workflow runs only from `main` and only after the checks pass.

Each release runs the migrations and the seed, starts the new version and waits for it to be healthy. If it is not, the previous version comes back and the deployment fails. The web is published after the API, so it never calls an older version of it.

The settings are listed in `apps/infra/.env.example`.

## Design decisions

- **Prisma** gives typed queries and versioned migrations, and stays behind the repository ports, so the domain does not depend on it.
- **EC2 instead of Lambda:** the API needs both a private database and internet access, and it runs a recurring job. One small server covers that without cold starts or a managed NAT gateway.
- **Stock is reserved before charging,** so two customers cannot pay for the last unit at the same time.
- **Progress survives a refresh,** except for the card details, which are never saved.
- **Purchases are remembered in the browser,** since the store has no accounts. See [Simulated session](#simulated-session).

## Credits

- Departments and municipalities come from DIVIPOLA, published by DANE at [datos.gov.co](https://www.datos.gov.co/resource/gdxc-w37w).
- Product photos are listed with their authors and licenses in [CREDITS.md](apps/web/public/images/products/CREDITS.md).
