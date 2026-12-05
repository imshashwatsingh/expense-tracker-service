import type { EmailMessage } from './types.js';

export const verificationEmail = (code: string): Omit<EmailMessage, 'to'> => ({
  subject: 'Verify your email',
  text: `Your verification code is ${code}. It expires in 10 minutes.`,
  html: `<p>Your verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`,
});

export const passwordResetEmail = (code: string): Omit<EmailMessage, 'to'> => ({
  subject: 'Reset your password',
  text: `Your password reset code is ${code}. It expires in 10 minutes.`,
  html: `<p>Your password reset code is <strong>${code}</strong>.</p><p>It expires in 10 minutes.</p>`,
});
