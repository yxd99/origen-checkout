import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

const TITLE = 'Origen API';

const DESCRIPTION = `
API of **Origen**, an online store for specialty coffee and brewing gear. It lists the products, charges a card and reports the result of each purchase.

Payments run against the gateway's sandbox, so no real money moves.

### How to make a payment

1. Pick a variant from \`GET /api/products\`.
2. Ask for the keys and acceptance tokens with \`GET /api/checkout/config\`.
3. Send the card **straight to the gateway**, never to this API, and keep the \`data.id\` it returns:

\`\`\`bash
curl -X POST "$GATEWAY_BASE_URL/tokens/cards" \\
  -H "Authorization: Bearer $PUBLIC_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"number":"4242424242424242","cvc":"123","exp_month":"12","exp_year":"29","card_holder":"ANA GOMEZ"}'
\`\`\`

4. Create the order with \`POST /api/transactions\`, using that token.
5. While its status is \`PENDING\`, check it with \`GET /api/transactions/{id}\`.

In the sandbox, \`4242 4242 4242 4242\` is approved and \`4111 1111 1111 1111\` is declined.

### Good to know

- **Amounts** are whole numbers in cents: \`3800000\` is $ 38.000 COP.
- **Access to a purchase:** there are no user accounts. Creating a transaction returns an \`accessToken\`, and reading it requires that value in the \`X-Transaction-Token\` header. Without it the answer is \`404\`.
- **Safe retries:** send an \`Idempotency-Key\` when creating a transaction. Repeating the request with the same key returns the same transaction instead of charging again.
- **Errors** share one format. Business errors add a stable \`code\`, and validation errors list each field in \`details\`.
- **Tracing:** every response has an \`X-Request-Id\`. Include it when reporting a problem.
`.trim();

const TAGS = [
  ['Products', 'Catalog, prices and stock'],
  ['Checkout', 'What the browser needs before paying'],
  ['Transactions', 'Pay for an order and follow it'],
  ['Webhooks', 'Events sent by the payment gateway'],
  ['Health', 'Service status'],
] as const;

export function setupOpenApi(app: INestApplication): void {
  const builder = new DocumentBuilder()
    .setTitle(TITLE)
    .setDescription(DESCRIPTION)
    .setVersion('1.0');
  for (const [name, description] of TAGS) builder.addTag(name, description);
  const config = builder.build();

  SwaggerModule.setup(
    'docs',
    app,
    () => SwaggerModule.createDocument(app, config, { autoTagControllers: false }),
    {
      customSiteTitle: TITLE,
      customCss: '.swagger-ui .topbar { display: none }',
      swaggerOptions: { displayRequestDuration: true, defaultModelsExpandDepth: 0 },
    },
  );
}
