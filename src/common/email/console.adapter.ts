import { logger } from '../logger.js';
import type { EmailMessage, EmailSender } from './types.js';

export class ConsoleEmailSender implements EmailSender {
  send(_message: EmailMessage): Promise<void> {
    // Avoid logging PII (recipient, subject content, codes) to stdout/logs.
    logger.info('Email (console provider) dispatched without PII in logs');
    return Promise.resolve();
  }
}
