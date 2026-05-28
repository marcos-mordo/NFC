import { Injectable, Logger } from '@nestjs/common';
import { ChipType } from '@prisma/client';
import type {
  NfcOperatorPort,
  NfcWriteBalanceInput,
  NfcWriteBalanceResult,
} from '@/shared/ports/nfc-operator.port';

/**
 * Adapter NFC "mock" — funciona sin claves del operador real.
 *
 * Comportamiento:
 *  - `validateUid`: acepta cualquier UID con formato hexadecimal válido (>= 8 chars).
 *    Devuelve `MIFARE_DESFIRE` por defecto (lo más común en transporte ES).
 *  - `writeBalance`: NUNCA escribe en el chip. Retorna `writtenOnChip: false`.
 *    El dominio interpreta esto correctamente: el saldo queda sólo en backend.
 *
 * Cuando se obtenga convenio, se sustituye por `DesfireOperatorAdapter`
 * (paquete `@nfc-operator/desfire`, no incluido) sin tocar el dominio.
 */
@Injectable()
export class MockNfcOperatorAdapter implements NfcOperatorPort {
  readonly name = 'mock-nfc';
  private readonly logger = new Logger(MockNfcOperatorAdapter.name);

  async validateUid(uid: string): Promise<{ valid: boolean; chipType?: ChipType }> {
    const valid = /^[0-9A-F]{8,40}$/i.test(uid);
    if (!valid) return { valid: false };
    return { valid: true, chipType: ChipType.MIFARE_DESFIRE };
  }

  async writeBalance(input: NfcWriteBalanceInput): Promise<NfcWriteBalanceResult> {
    this.logger.warn(
      `writeBalance NO disponible en adapter mock (uid=${input.uid}, balance=${input.newBalanceCents}) — saldo permanecerá en backend`,
    );
    return {
      success: true,
      writtenOnChip: false,
      errorMessage: 'Operador NFC en modo mock: saldo sólo en backend',
    };
  }
}
