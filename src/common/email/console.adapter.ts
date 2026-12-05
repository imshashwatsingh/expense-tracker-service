import type { EmailMessage, EmailSender } from './types.js';

export class ConsoleEmailSender implements EmailSender {
  send(message: EmailMessage): Promise<void> {
    console.log(`[email:console] to=${message.to} subject="${message.subject}"`);
    console.log(message.text);
    return Promise.resolve();
  }
}
