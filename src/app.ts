import express from 'express';
import cors, { type CorsOptions } from 'cors';

import config from './config/index.js';
import errorHandler from './common/middleware/error.middleware.js';
import healthRoutes from './modules/health/health.routes.js';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Requests without an Origin (curl, server-to-server) are allowed.
    if (!origin || config.corsOrigins.includes(origin)) {
      callback(null, true);
      return;
    }

    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));

app.get('/', (_req, res) => {
  res.status(200).json({ success: true, message: 'Welcome to the Expense Tracker API' });
});

app.use('/health', healthRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

export default app;
