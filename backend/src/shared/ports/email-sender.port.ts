/**
 * Puerto para envío de email transaccional.
 *
 * Implementaciones:
 *  - `ConsoleEmailAdapter` — log a stdout (dev / CI)
 *  - `SmtpEmailAdapter` — nodemailer contra SMTP real
 *
 * En producción se puede añadir `SesAdapter` (AWS SES) o `SendGridAdapter` sin
 * tocar los servicios que consumen este puerto.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
  tag?: string;            // etiqueta para tracking
  metadata?: Record<string, string>;
}

export interface EmailSenderPort {
  readonly name: string;
  send(message: EmailMessage): Promise<{ messageId?: string; accepted: boolean }>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
