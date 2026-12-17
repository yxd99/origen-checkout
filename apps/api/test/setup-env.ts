process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS ??= 'http://localhost:5173';
process.env.DATABASE_URL ??= 'postgresql://payments:payments@localhost:5432/payments';
