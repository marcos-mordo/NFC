import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { AppConfig } from '@/config/app.config';
import type { EmailSenderPort, EmailMessage } from '@/shared/ports/email-sender.port';

/**
 * Adapter SMTP usando nodemailer. Funciona con cualquier proveedor SMTP estándar
 * (AWS SES SMTP, Mailgun SMTP, Sendinblue, MailHog en dev).
 *
 * Para producción de alto volumen es preferible un adapter dedicado de API HTTP
 * (SES API, SendGrid API) — se añade sin tocar el dominio.
 */
@Injectable()
export class SmtpEmailAdapter implements EmailSenderPort {
  readonly name = 'smtp';
  private readonly logger = new Logger(SmtpEmailAdapter.name);
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: AppConfig) {
    const host = config.get('SMTP_HOST');
    const port = config.get('SMTP_PORT');
    if (!host || !port) {
      throw new Error('SMTP_HOST y SMTP_PORT son obligatorios cuando EMAIL_PROVIDER=smtp');
    }
    this.transporter = createTransport({
      host,
      port,
      secure: config.get('SMTP_SECURE'),
      auth: config.get('SMTP_USER') && config.get('SMTP_PASS')
        ? { user: config.get('SMTP_USER')!, pass: config.get('SMTP_PASS')! }
        : undefined,
    });
    this.from = config.get('EMAIL_FROM');
  }

  async send(msg: EmailMessage) {
    try {
      const info = await this.transporter.sendMail({
        from: this.from,
        to: msg.to,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        headers: msg.tag ? { 'X-Tag': msg.tag } : undefined,
      });
      return { messageId: info.messageId, accepted: (info.accepted?.length ?? 0) > 0 };
    } catch (err) {
      this.logger.error(`Fallo enviando email a ${msg.to}`, err);
      return { accepted: false };
    }
  }
}
