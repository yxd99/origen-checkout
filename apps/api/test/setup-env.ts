process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS ??= 'http://localhost:5173';
process.env.DATABASE_URL ??= 'postgresql://payments:payments@localhost:5432/payments';
process.env.GATEWAY_BASE_URL ??= 'https://sandbox.gateway.test/v1';
process.env.GATEWAY_PUBLIC_KEY ??= 'pub_test_key';
process.env.GATEWAY_PRIVATE_KEY ??= 'prv_test_key';
process.env.GATEWAY_INTEGRITY_SECRET ??= 'test_integrity_secret';
process.env.GATEWAY_EVENTS_SECRET ??= 'test_events_secret';
