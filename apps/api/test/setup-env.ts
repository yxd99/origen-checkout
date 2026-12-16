// Baseline environment for unit tests. Individual tests pass their own source to loadEnv.
process.env.NODE_ENV = 'test';
process.env.CORS_ORIGINS ??= 'http://localhost:5173';
