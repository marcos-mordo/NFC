import type { ChipType } from '@prisma/client';

/**
 * Puerto para operaciones sobre tarjetas físicas NFC reales.
 *
 * Las implementaciones reales (MIFARE DESFire, Calypso) requieren claves
 * criptográficas del operador del transporte, que sólo se obtienen vía
 * convenio con el Ayuntamiento. Hasta entonces, MockNfcOperatorAdapter
 * trabaja sólo con UID + saldo centralizado en backend.
 */

export interface NfcReadResult {
  uid: string;             // hex en mayúsculas
  chipType: ChipType;
  rawAtqa?: string;
  rawSak?: string;
  serialNumber?: string;
}

export interface NfcWriteBalanceInput {
  uid: string;
  newBalanceCents: number;
  /** Token criptográfico que demuestra autorización del backend. */
  authToken: string;
}

export interface NfcWriteBalanceResult {
  success: boolean;
  /** Si la pasarela operadora no permite escritura, el saldo queda sólo en backend. */
  writtenOnChip: boolean;
  errorMessage?: string;
}

export interface NfcOperatorPort {
  readonly name: string;
  /** Valida un UID leído por la app móvil contra la base operadora (si existe). */
  validateUid(uid: string): Promise<{ valid: boolean; chipType?: ChipType }>;
  /**
   * Intenta escribir saldo en el chip. Si la pasarela operadora no lo permite
   * (caso típico sin convenio), devuelve `writtenOnChip: false` — el dominio
   * debe persistir saldo en backend y considerarlo fuente de verdad.
   */
  writeBalance(input: NfcWriteBalanceInput): Promise<NfcWriteBalanceResult>;
}

export const NFC_OPERATOR = Symbol('NFC_OPERATOR');
