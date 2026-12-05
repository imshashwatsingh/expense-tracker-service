import pino from 'pino';

import config from '../config/index.js';

export const logger = pino({
  base: null,
  level: config.isTest ? 'silent' : config.logLevel,
  redact: {
    paths: [
      'req.headers.authorization',
      'password',
      'currentPassword',
      'newPassword',
      'passwordHash',
      'refreshToken',
      'idToken',
      'code',
      'email',
      '*.password',
      '*.currentPassword',
      '*.newPassword',
      '*.passwordHash',
      '*.refreshToken',
      '*.idToken',
      '*.code',
      '*.email',
    ],
    censor: '[REDACTED]',
  },
});
