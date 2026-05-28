import { Inject, Injectable } from '@nestjs/common';
import { AppConfig } from '@/config/app.config';
import { EMAIL_SENDER, EmailSenderPort } from '@/shared/ports/email-sender.port';

/**
 * Servicio de email con templates predefinidos. Cada método compone HTML+text
 * y delega en el adapter. Los templates están **inline** a propósito — para
 * un volumen bajo de mails transaccionales es lo más simple y testeable.
 *
 * Cuando crezca a > 10 templates o haya marca corporativa rica, migrar a
 * `react-email` o `mjml` con build-step.
 */
@Injectable()
export class EmailService {
  constructor(
    @Inject(EMAIL_SENDER) private readonly sender: EmailSenderPort,
    private readonly config: AppConfig,
  ) {}

  async sendEmailVerification(to: string, name: string, token: string): Promise<void> {
    const link = `${this.config.get('APP_PUBLIC_URL')}/verify-email?token=${encodeURIComponent(token)}`;
    await this.sender.send({
      to,
      subject: 'Confirma tu email — NFC Transporte El Puerto',
      tag: 'email-verification',
      text: `Hola ${name},\n\nConfirma tu email pulsando este enlace:\n${link}\n\nEl enlace expira en 24 horas.\n\nSi no creaste la cuenta, ignora este mensaje.`,
      html: this.layout(
        'Confirma tu email',
        `<p>Hola <strong>${this.escape(name)}</strong>,</p>
         <p>Pulsa el botón para confirmar tu cuenta.</p>
         ${this.button(link, 'Confirmar email')}
         <p>O copia este enlace: <a href="${link}">${link}</a></p>
         <p style="color:#666;font-size:12px">El enlace expira en 24 horas. Si no creaste la cuenta, ignora este mensaje.</p>`,
      ),
    });
  }

  async sendPasswordReset(to: string, name: string, token: string): Promise<void> {
    const link = `${this.config.get('APP_PUBLIC_URL')}/reset-password?token=${encodeURIComponent(token)}`;
    await this.sender.send({
      to,
      subject: 'Recuperación de contraseña — NFC Transporte',
      tag: 'password-reset',
      text: `Hola ${name},\n\nRecibimos una solicitud para restablecer tu contraseña. Pulsa este enlace (válido 1 hora):\n${link}\n\nSi no fuiste tú, ignora este email y tu contraseña seguirá segura.`,
      html: this.layout(
        'Recupera tu contraseña',
        `<p>Hola <strong>${this.escape(name)}</strong>,</p>
         <p>Recibimos una solicitud para restablecer tu contraseña.</p>
         ${this.button(link, 'Restablecer contraseña')}
         <p>O copia este enlace: <a href="${link}">${link}</a></p>
         <p style="color:#666;font-size:12px">Válido 1 hora. Si no la solicitaste, ignora este mensaje — tu contraseña seguirá segura.</p>`,
      ),
    });
  }

  /** Email de aviso ante login desde IP no vista antes. */
  async sendNewLoginAlert(input: {
    to: string;
    name: string;
    ipAddress: string;
    userAgent: string;
    when: Date;
  }): Promise<void> {
    const whenStr = input.when.toLocaleString('es-ES', { timeZone: 'Europe/Madrid' });
    await this.sender.send({
      to: input.to,
      subject: 'Nuevo inicio de sesión detectado',
      tag: 'security-new-login',
      text: `Hola ${input.name},\n\nDetectamos un inicio de sesión desde una ubicación o dispositivo nuevo:\n\n- Fecha: ${whenStr}\n- IP: ${input.ipAddress}\n- Dispositivo: ${input.userAgent}\n\nSi fuiste tú, ignora este mensaje. Si no, cambia tu contraseña inmediatamente y revisa los dispositivos conectados.`,
      html: this.layout(
        'Nuevo inicio de sesión',
        `<p>Hola <strong>${this.escape(input.name)}</strong>,</p>
         <p>Detectamos un inicio de sesión desde una ubicación o dispositivo nuevo:</p>
         <table style="border-collapse:collapse;width:100%;margin:16px 0">
           <tr><td style="padding:8px;border:1px solid #eee">Fecha</td><td style="padding:8px;border:1px solid #eee"><strong>${this.escape(whenStr)}</strong></td></tr>
           <tr><td style="padding:8px;border:1px solid #eee">IP</td><td style="padding:8px;border:1px solid #eee"><code>${this.escape(input.ipAddress)}</code></td></tr>
           <tr><td style="padding:8px;border:1px solid #eee">Dispositivo</td><td style="padding:8px;border:1px solid #eee">${this.escape(input.userAgent)}</td></tr>
         </table>
         <p>Si fuiste tú, no hace falta hacer nada.</p>
         <p style="color:#c62828"><strong>Si NO fuiste tú</strong>, cambia tu contraseña inmediatamente desde la app y revisa los dispositivos conectados.</p>`,
      ),
    });
  }

  async sendRechargeConfirmation(to: string, name: string, amountEuros: string, newBalanceEuros: string): Promise<void> {
    await this.sender.send({
      to,
      subject: `Recarga confirmada: ${amountEuros}`,
      tag: 'recharge-confirmation',
      text: `Hola ${name},\n\nTu recarga de ${amountEuros} se ha aplicado. Saldo actual: ${newBalanceEuros}.`,
      html: this.layout(
        'Recarga confirmada',
        `<p>Hola <strong>${this.escape(name)}</strong>,</p>
         <p>Tu recarga se ha aplicado correctamente.</p>
         <table style="border-collapse:collapse;width:100%;margin:16px 0">
           <tr><td style="padding:8px;border:1px solid #eee">Importe</td><td style="padding:8px;border:1px solid #eee"><strong>${amountEuros}</strong></td></tr>
           <tr><td style="padding:8px;border:1px solid #eee">Saldo actual</td><td style="padding:8px;border:1px solid #eee"><strong>${newBalanceEuros}</strong></td></tr>
         </table>`,
      ),
    });
  }

  // --------- helpers de plantillado ---------

  private layout(title: string, contentHtml: string): string {
    return `<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${this.escape(title)}</title></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;background:#f5f7fa;padding:24px;margin:0">
  <table role="presentation" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,.08)">
    <tr><td style="background:#1e88e5;color:#fff;padding:20px 24px"><strong>NFC Transporte</strong> · El Puerto de Santa María</td></tr>
    <tr><td style="padding:24px;color:#1a1a1a;line-height:1.5">
      <h2 style="margin:0 0 12px;font-size:20px">${this.escape(title)}</h2>
      ${contentHtml}
    </td></tr>
    <tr><td style="padding:16px 24px;background:#fafafa;color:#777;font-size:12px;text-align:center">
      Este es un mensaje automático. Por favor, no respondas a este email.
    </td></tr>
  </table>
</body></html>`;
  }

  private button(href: string, label: string): string {
    return `<p style="text-align:center;margin:24px 0">
      <a href="${href}" style="display:inline-block;padding:12px 24px;background:#1e88e5;color:#fff;text-decoration:none;border-radius:6px;font-weight:600">${this.escape(label)}</a>
    </p>`;
  }

  private escape(s: string): string {
    return s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}
