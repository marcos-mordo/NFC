import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { EmailSenderPort, EmailMessage } from '@/shared/ports/email-sender.port';

/**
 * Adapter de email para desarrollo/CI: imprime el mail en stdout en vez de enviarlo.
 *
 * En dev local, esto te permite copiar/pegar el link de verificación del log
 * sin necesidad de SMTP. Los tests e2e también dependen de este comportamiento.
 */
@Injectable()
export class ConsoleEmailAdapter implements EmailSenderPort {
  readonly name = 'console';
  private readonly logger = new Logger(ConsoleEmailAdapter.name);

  async send(msg: EmailMessage) {
    const id = randomUUID();
    this.logger.log(
      `📧 [CONSOLE EMAIL] id=${id} to=${msg.to} subject="${msg.subject}" tag=${msg.tag ?? '-'}\n${msg.text ?? msg.html.replace(/<[^>]+>/g, '')}`,
    );
    return { messageId: id, accepted: true };
  }
}
