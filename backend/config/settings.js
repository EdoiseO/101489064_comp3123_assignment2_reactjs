const jwt = require('jsonwebtoken');

const jwtSecret = process.env.JWT_SECRET;
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '1h';

if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32 || jwtSecret.startsWith('replace-')) {
  throw new Error('Set JWT_SECRET to a random value of at least 32 bytes');
}

// Check the token lifetime at startup, before accepting login requests.
jwt.sign({}, jwtSecret, { expiresIn: jwtExpiresIn });

function positiveInteger(value, fallback) {
  const number = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(number) || number < 1) {
    throw new Error('Rate-limit settings must be positive integers');
  }
  return number;
}

const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 10) {
  throw new Error('Invalid TRUST_PROXY_HOPS');
}

module.exports = {
  jwtSecret,
  jwtExpiresIn,
  trustProxyHops,
  rateWindowMs: positiveInteger(process.env.RATE_WINDOW_MS, 15 * 60 * 1000),
  authLimit: positiveInteger(process.env.AUTH_RATE_LIMIT, 20),
  apiLimit: positiveInteger(process.env.API_RATE_LIMIT, 300)
};
