import config from '../../config/index.js';
import ApiError from '../utils/api-error.js';
import { ConsoleEmailSender } from './console.adapter.js';
import { ResendEmailSender } from './resend.adapter.js';
import { SmtpEmailSender } from './smtp.adapter.js';
import type { EmailSender } from './types.js';

class DisabledEmailSender implements EmailSender {
  send(): Promise<void> {
    return Promise.reject(ApiError.internal('Email is not configured', 'email_not_configured'));
  }
}

const createEmailSender = (): EmailSender => {
  switch (config.emailProvider) {
    case 'console':
      return new ConsoleEmailSender();
    case 'resend':
      if (!config.resendApiKey || !config.emailFrom) {
        throw new Error('Resend requires RESEND_API_KEY and EMAIL_FROM');
      }
      return new ResendEmailSender(config.resendApiKey, config.emailFrom);
    case 'smtp':
      if (!config.smtpUrl || !config.emailFrom) {
        throw new Error('SMTP requires SMTP_URL and EMAIL_FROM');
      }
      return new SmtpEmailSender(config.smtpUrl, config.emailFrom);
    default:
      return new DisabledEmailSender();
  }
};

/**
 * Singleton so tests can spy on send() to capture verification and reset codes.
 */
export const emailSender: EmailSender = createEmailSender();
