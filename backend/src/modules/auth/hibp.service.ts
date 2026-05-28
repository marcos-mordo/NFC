import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';

/**
 * Cliente del API de Have I Been Pwned (Pwned Passwords) con k-anonymity.
 *
 * Cómo funciona la k-anonymity (el password NUNCA sale del servidor en claro):
 *  1. Calculamos sha1(password) uppercase = 40 chars hex.
 *  2. Enviamos a la API SÓLO los **primeros 5 chars** del hash.
 *  3. API responde con cientos de hashes que empiezan por ese prefijo + cuántas
 *     veces aparecen en breaches conocidos.
 *  4. Buscamos el sufijo de NUESTRO hash en esa lista localmente.
 *
 * Política:
 *  - `> 100_000 breaches` → BLOQUEAR (top de las leaks comunes — atacante
 *    probará esto en credential stuffing en los primeros minutos).
 *  - `> 0 breaches` → WARN (la UI puede sugerir cambiar pero deja continuar).
 *  - `0 breaches` → OK.
 *
 * Fallback: si la API de HIBP cae (timeout, error 5xx), permitimos el password.
 * Es preferible a bloquear todos los registros si la dependencia externa falla.
 * Loggeamos como WARNING para investigar.
 *
 * Sin token requerido para el endpoint de passwords (es gratis y abierto).
 */
@Injectable()
export class HibpService {
  private readonly logger = new Logger(HibpService.name);
  private static readonly API_URL = 'https://api.pwnedpasswords.com/range';
  private static readonly TIMEOUT_MS = 3000;
  private static readonly BLOCK_THRESHOLD = 100_000;

  /**
   * Devuelve el número de veces que el password aparece en breaches.
   * 0 = limpio. > 0 = comprometido. -1 = no se pudo comprobar.
   */
  async breachCount(password: string): Promise<number> {
    const sha1 = createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
    const prefix = sha1.substring(0, 5);
    const suffix = sha1.substring(5);

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), HibpService.TIMEOUT_MS);
      const res = await fetch(`${HibpService.API_URL}/${prefix}`, {
        signal: controller.signal,
        headers: { 'Add-Padding': 'true' }, // ofusca el número de hashes devueltos
      });
      clearTimeout(timeout);

      if (!res.ok) {
        this.logger.warn(`HIBP devolvió ${res.status}; permitimos password por fallback`);
        return -1;
      }
      const body = await res.text();
      for (const line of body.split('\n')) {
        const [s, count] = line.trim().split(':');
        if (s === suffix) {
          return parseInt(count, 10);
        }
      }
      return 0;
    } catch (err) {
      this.logger.warn(`HIBP no accesible (${(err as Error).message}); fallback permitir`);
      return -1;
    }
  }

  /**
   * Devuelve `null` si el password es aceptable (o HIBP cayó), o un mensaje
   * de error para mostrar al usuario si está bloqueado.
   */
  async assertNotBreached(password: string): Promise<string | null> {
    const count = await this.breachCount(password);
    if (count >= HibpService.BLOCK_THRESHOLD) {
      return `Esta contraseña ha sido vista en ${count.toLocaleString('es-ES')} filtraciones de datos conocidas. Elige otra.`;
    }
    return null;
  }
}
