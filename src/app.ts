import cors, { type CorsOptions } from 'cors';
import express from 'express';
import helmet from 'helmet';

import errorHandler from './common/middleware/error.middleware.js';
import loggingMiddleware from './common/middleware/logging.middleware.js';
import { globalLimiter } from './common/middleware/rate-limit.middleware.js';
import ApiError from './common/utils/api-error.js';
import config from './config/index.js';
import authRoutes from './modules/auth/auth.routes.js';
import healthRoutes from './modules/health/health.routes.js';

const app = express();

// Vercel terminates TLS at its proxy, so trust the first proxy hop.
app.set('trust proxy', 1);

app.use(helmet());
app.use(loggingMiddleware);
app.use(globalLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Requests without an Origin (curl, server-to-server) are allowed.
    if (!origin || config.corsOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(ApiError.forbidden('Not allowed by CORS', 'cors_denied'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));

app.get('/', (_req, res) => {
  res.status(200).json({ success: true, message: 'Welcome to the Expense Tracker API' });
});

app.use(healthRoutes);
app.use('/api/auth', authRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

export default app;
