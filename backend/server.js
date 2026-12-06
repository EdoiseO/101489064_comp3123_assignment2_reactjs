const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const cors = require('cors');
const pictureRoutes = require('./routes/pictureRoutes');
const { rateLimit } = require('express-rate-limit');
const { randomUUID } = require('node:crypto');
const settings = require('./config/settings');
const { connectDatabase } = require('./config/database');
const { createLogger } = require('./utils/logger');
const ApiError = require('./utils/ApiError');
const userRoutes = require('./routes/userRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const errorHandler = require('./middleware/errorHandler');

const log = createLogger();
const app = express();

// Middleware runs in this order before the routes.
app.set('trust proxy', settings.trustProxyHops);
app.disable('x-powered-by');
app.use(helmet());
const frontendOrigin = process.env.CORS_ORIGIN || 'http://localhost:4173';
if (new URL(frontendOrigin).origin !== frontendOrigin) throw Error('CORS_ORIGIN must contain one exact origin');
app.use(cors({
  origin: (origin, done) => done(null, origin === frontendOrigin),
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type'],
  exposedHeaders: ['Retry-After', 'X-Request-ID']
}));
app.use((req, res, next) => {
  req.requestId = randomUUID();
  req.log = log;
  res.setHeader('X-Request-ID', req.requestId);
  res.setHeader('Cache-Control', 'no-store');
  const start = Date.now();

  res.on('finish', () => {
    // Log route templates, not URLs containing user data.
    const route = req.route ? (req.logRoutePrefix || '') + req.route.path : '<unmatched>';
    log('request', {
      requestId: req.requestId,
      method: req.method,
      route,
      status: res.statusCode,
      durationMs: Date.now() - start
    });
  });
  next();
});

function limiter(limit, code) {
  return rateLimit({
    windowMs: settings.rateWindowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new ApiError(429, code, 'Too many requests. Please try again later.'));
    }
  });
}

app.use('/api', limiter(settings.apiLimit, 'API_RATE_LIMIT'));
app.use('/api/v1/user', limiter(settings.authLimit, 'AUTH_RATE_LIMIT'));
app.use(express.json({ limit: '16kb' }));

app.get('/', (req, res) => {
  res.json({ message: 'COMP3123 Assignment 2 employee API', health: '/health' });
});

// Exported apps also need a connection when hosted. The connection is reused.
app.use(['/api', '/uploads'], async (req, res, next) => {
  await connectDatabase();
  next();
});

app.get('/health', async (req, res) => {
  let connected = false;
  try {
    await connectDatabase();
    connected = mongoose.connection.readyState === 1;
  } catch {
    req.log('health_database_unavailable', { requestId: req.requestId, status: 503 });
  }
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'degraded',
    database: connected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/v1/user', userRoutes);
app.use('/api/v1/emp', employeeRoutes);
app.use('/uploads', pictureRoutes);

app.use((req, res, next) => {
  next(new ApiError(404, 'ROUTE_NOT_FOUND', 'Route not found'));
});
app.use(errorHandler);

// Only listen here when running `node server.js`, not when importing the app.
if (require.main === module) {
  connectDatabase().then(() => {
    const port = Number(process.env.PORT || 8082);
    const server = app.listen(port, () => {
      const listeningPort = server.address().port;
      log('server_started', { port: listeningPort });
      console.log(`Employee API listening at http://localhost:${listeningPort}`);
    });
    server.on('error', () => {
      log('server_start_failed');
      process.exitCode = 1;
    });
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      }));
    }
  }).catch(() => {
    log('database_connection_failed');
    console.error('Could not connect to MongoDB. Check configuration and network access.');
    process.exitCode = 1;
  });
}

// CommonJS Express entry point supported by Vercel.
module.exports = app;
