import 'dotenv/config';

const read = key => process.env[key]?.trim();

export const runtimeEnv = Object.freeze({
  get nodeEnv() { return read('NODE_ENV') || 'development'; },
  get port() { return read('PORT'); },
  get mongoUri() { return read('MONGODB_URI'); },
  logLevel(nodeEnv = this.nodeEnv) { return read('LOG_LEVEL') || (nodeEnv === 'production' ? 'info' : 'debug'); },
  get swaggerValue() { return read('ENABLE_SWAGGER') || 'true'; },
  get swaggerEnabled() { return this.swaggerValue === 'true'; },
  get uploadsDir() { return read('UPLOADS_DIR') || null; },
  get externalServiceUrl() { return read('EXTERNAL_SERVICE_URL') || null; },
  get isProduction() { return this.nodeEnv === 'production'; },
  has(key) { return Boolean(read(key)); }
});
