import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import { AppConfig } from '@/config/app.config';
import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  let service: CryptoService;

  beforeAll(() => {
    const key = randomBytes(32).toString('base64');
    const env: Record<string, unknown> = { VIRTUAL_CARD_ENCRYPTION_KEY: key };
    const configService = {
      get: <K extends string>(k: K) => env[k],
    } as unknown as ConfigService;
    const appConfig = new AppConfig(configService as never);
    service = new CryptoService(appConfig);
  });

  it('cifra y descifra preservando el plaintext', () => {
    const plaintext = '{"cardId":"abc","exp":1234567890}';
    const encrypted = service.encrypt(plaintext);
    expect(encrypted.split('.')).toHaveLength(3);
    expect(service.decrypt(encrypted)).toBe(plaintext);
  });

  it('respeta el AAD: descifrar con AAD distinto debe fallar', () => {
    const encrypted = service.encrypt('payload', 'context-A');
    expect(() => service.decrypt(encrypted, 'context-B')).toThrow();
  });

  it('sha256 es determinista', () => {
    expect(service.sha256('hello')).toBe(service.sha256('hello'));
  });

  it('safeEqual compara correctamente', () => {
    expect(service.safeEqual('abc', 'abc')).toBe(true);
    expect(service.safeEqual('abc', 'abd')).toBe(false);
    expect(service.safeEqual('abc', 'abcd')).toBe(false);
  });
});
