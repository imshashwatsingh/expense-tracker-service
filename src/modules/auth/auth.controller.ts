import type { NextFunction, Request, Response } from 'express';

import ApiError from '../../common/utils/api-error.js';
import ApiResponse from '../../common/utils/api-response.js';
import * as authService from './auth.service.js';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  GoogleSignInInput,
  LoginInput,
  RefreshTokenInput,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from './dto/auth.dto.js';

const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as RegisterInput;
    const result = await authService.register(input);

    ApiResponse.created(res, 'Account created', {
      ...result,
      message: result.requiresEmailVerification
        ? 'Check your email for the verification code'
        : 'Account created and signed in',
    });
  } catch (error) {
    next(error);
  }
};

const verifyEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as VerifyEmailInput;
    const session = await authService.verifyEmail(input);

    ApiResponse.ok(res, 'Email verified', session);
  } catch (error) {
    next(error);
  }
};

const resendOtp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as ResendOtpInput;
    await authService.resendVerificationCode(input.email);

    ApiResponse.ok(res, 'If the account exists and is unverified, a new code has been sent');
  } catch (error) {
    next(error);
  }
};

const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as LoginInput;
    const session = await authService.login(input);

    ApiResponse.ok(res, 'Logged in', session);
  } catch (error) {
    next(error);
  }
};

const forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as ForgotPasswordInput;
    await authService.forgotPassword(input.email);

    ApiResponse.ok(res, 'If the account exists, a password reset code has been sent');
  } catch (error) {
    next(error);
  }
};

const resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as ResetPasswordInput;
    const user = await authService.resetPassword(input);

    ApiResponse.ok(res, 'Password reset', { user });
  } catch (error) {
    next(error);
  }
};

const google = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as GoogleSignInInput;
    const session = await authService.signInWithGoogle(input.idToken);

    ApiResponse.ok(res, 'Signed in with Google', session);
  } catch (error) {
    next(error);
  }
};

const refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const input = req.body as RefreshTokenInput;
    const tokens = await authService.refreshSession(input.refreshToken);

    ApiResponse.ok(res, 'Session refreshed', tokens);
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'auth_required');
    }

    const input = req.body as ChangePasswordInput;
    const session = await authService.changePassword(req.user.id, input);

    ApiResponse.ok(res, 'Password updated', session);
  } catch (error) {
    next(error);
  }
};

const me = (req: Request, res: Response, next: NextFunction): void => {
  try {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required', 'auth_required');
    }

    ApiResponse.ok(res, 'Current user', { user: req.user });
  } catch (error) {
    next(error);
  }
};

export {
  changePassword,
  forgotPassword,
  google,
  login,
  me,
  refresh,
  register,
  resendOtp,
  resetPassword,
  verifyEmail,
};
