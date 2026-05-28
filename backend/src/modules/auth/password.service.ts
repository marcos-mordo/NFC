import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Hash y verificación de contraseñas con argon2id.
 *
 * Parámetros (OWASP 2024+):
 *  - type: argon2id (resistente a side-channel y GPU)
 *  - memoryCost: 64 MiB (65536)
 *  - timeCost: 3 iteraciones
 *  - parallelism: 1
 *
 * Estos valores se elevan automáticamente sin invalidar hashes anteriores:
 * argon2 verifica con los parámetros embebidos en el hash, y `needsRehash`
 * detecta cuándo subirlos en el siguiente login.
 */
@Injectable()
export class PasswordService {
  private readonly options: argon2.Options = {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  };

  hash(password: string): Promise<string> {
    return argon2.hash(password, this.options);
  }

  verify(hash: string, password: string): Promise<boolean> {
    return argon2.verify(hash, password);
  }

  needsRehash(hash: string): boolean {
    return argon2.needsRehash(hash, this.options);
  }
}
