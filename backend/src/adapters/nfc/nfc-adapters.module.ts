import { Global, Module } from '@nestjs/common';
import { NFC_OPERATOR } from '@/shared/ports/nfc-operator.port';
import { MockNfcOperatorAdapter } from './mock-nfc-operator.adapter';

/**
 * Hoy sólo registramos el adapter mock. El `DesfireOperatorAdapter` se
 * añadirá cuando exista convenio con el operador del transporte.
 */
@Global()
@Module({
  providers: [
    MockNfcOperatorAdapter,
    { provide: NFC_OPERATOR, useExisting: MockNfcOperatorAdapter },
  ],
  exports: [NFC_OPERATOR],
})
export class NfcAdaptersModule {}
