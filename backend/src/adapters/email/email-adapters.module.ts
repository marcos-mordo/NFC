import { Global, Module } from '@nestjs/common';
import { AppConfig } from '@/config/app.config';
import { EMAIL_SENDER } from '@/shared/ports/email-sender.port';
import { ConsoleEmailAdapter } from './console-email.adapter';
import { SmtpEmailAdapter } from './smtp-email.adapter';

/**
 * Selección de adapter por `EMAIL_PROVIDER`:
 *   - 'console' → ConsoleEmailAdapter (dev/CI)
 *   - 'smtp' → SmtpEmailAdapter (requiere SMTP_HOST/PORT)
 */
@Global()
@Module({
  providers: [
    ConsoleEmailAdapter,
    {
      provide: SmtpEmailAdapter,
      inject: [AppConfig],
      useFactory: (config: AppConfig) =>
        config.get('EMAIL_PROVIDER') === 'smtp' ? new SmtpEmailAdapter(config) : null,
    },
    {
      provide: EMAIL_SENDER,
      inject: [AppConfig, ConsoleEmailAdapter, SmtpEmailAdapter],
      useFactory: (
        config: AppConfig,
        consoleAdapter: ConsoleEmailAdapter,
        smtpAdapter: SmtpEmailAdapter | null,
      ) => {
        return config.get('EMAIL_PROVIDER') === 'smtp' && smtpAdapter ? smtpAdapter : consoleAdapter;
      },
    },
  ],
  exports: [EMAIL_SENDER],
})
export class EmailAdaptersModule {}
