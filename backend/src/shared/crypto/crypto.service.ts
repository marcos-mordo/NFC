import { Injectable } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'crypto';
import { AppConfig } from '@/config/app.config';

/**
 * Servicio centralizado para operaciones criptográficas:
 *  - AES-256-GCM para tokens de tarjetas virtuales (HCE / QR)
 *  - HMAC para firmas y antifraude
 *  - Hashes (sha256) para almacenamiento de refresh tokens
 *
 * No usar para passwords — eso va con argon2 en AuthService.
 */
@Injectable()
export class CryptoService {
  private readonly key: Buffer;

  constructor(config: AppConfig) {
    this.key = Buffer.from(config.get('VIRTUAL_CARD_ENCRYPTION_KEY'), 'base64');
    if (this.key.length !== 32) {
      throw new Error('VIRTUAL_CARD_ENCRYPTION_KEY debe ser 32 bytes (AES-256)');
    }
  }

  /** Cifra un payload con AES-256-GCM. Devuelve `iv.ciphertext.tag` en base64url. */
  encrypt(plaintext: string, aad?: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    if (aad) cipher.setAAD(Buffer.from(aad, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv.toString('base64url'), encrypted.toString('base64url'), tag.toString('base64url')].join(
      '.',
    );
  }

  /** Descifra un payload generado por `encrypt`. Lanza si la integridad falla. */
  decrypt(payload: string, aad?: string): string {
    const [ivB64, ctB64, tagB64] = payload.split('.');
    if (!ivB64 || !ctB64 || !tagB64) {
      throw new Error('Formato de cifrado inválido');
    }
    const iv = Buffer.from(ivB64, 'base64url');
    const ciphertext = Buffer.from(ctB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    if (aad) decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  }

  sha256(input: string | Buffer): string {
    return createHash('sha256').update(input).digest('hex');
  }

  hmac(input: string, secret: string): string {
    return createHmac('sha256', secret).update(input).digest('hex');
  }

  randomToken(bytes = 32): string {
    return randomBytes(bytes).toString('base64url');
  }

  /** Comparación en tiempo constante para evitar timing attacks. */
  safeEqual(a: string, b: string): boolean {
    const ab = Buffer.from(a);
    const bb = Buffer.from(b);
    if (ab.length !== bb.length) return false;
    return timingSafeEqual(ab, bb);
  }
}
