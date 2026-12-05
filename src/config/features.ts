import config from './index.js';

export const features = {
  passwordAuth: true,
  googleAuth: config.googleClientIds.length > 0,
  gmailSync: false,
  requireEmailVerification: config.requireEmailVerification,
} as const;
