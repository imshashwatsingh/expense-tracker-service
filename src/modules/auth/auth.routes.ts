import { Router } from 'express';

import {
  authLimiter,
  loginLimiter,
  otpRequestLimiter,
} from '../../common/middleware/rate-limit.middleware.js';
import { validate } from '../../common/middleware/validate.middleware.js';
import * as authController from './auth.controller.js';
import authenticate from './auth.middleware.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  googleSignInSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resendOtpSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from './dto/auth.dto.js';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), authController.verifyEmail);
router.post('/resend-otp', otpRequestLimiter, validate(resendOtpSchema), authController.resendOtp);
router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post(
  '/forgot-password',
  otpRequestLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);
router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword,
);
router.post('/google', authLimiter, validate(googleSignInSchema), authController.google);
router.post('/refresh', authLimiter, validate(refreshTokenSchema), authController.refresh);
router.put(
  '/password',
  authenticate,
  validate(changePasswordSchema),
  authController.changePassword,
);
router.get('/me', authenticate, authController.me);

export default router;
