import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CardStatus, CardType } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { CryptoService } from '@/shared/crypto/crypto.service';
import { AppConfig } from '@/config/app.config';
import { CardsRepository } from '../cards/cards.repository';

/**
 * Tarjetas virtuales (HCE Android + QR iOS).
 *
 * Modelo:
 *  - Cada usuario tiene como máximo una `VirtualCard` activa por dispositivo.
 *  - El backend emite tokens cifrados (AES-256-GCM) con TTL corto (`VIRTUAL_CARD_TOKEN_TTL`).
 *  - El token contiene: cardId, virtualCardId, exp, rotation, deviceFingerprint.
 *    AAD = `virtual-card-v1` para evitar reuso cruzado con otros tokens del sistema.
 *  - El validador del bus decifra el token al leer el QR / NFC HCE; si exp pasa,
 *    rechaza y pide al usuario regenerar.
 *  - Rotación: cada `issueToken` incrementa `rotationCount` y revoca el anterior.
 *
 * Notas iOS:
 *  - HCE no disponible. El token se muestra como QR dinámico en la app que rota
 *    cada N segundos en pantalla. El validador lo escanea como cualquier QR.
 */
@Injectable()
export class VirtualCardsService {
  private static readonly TOKEN_AAD = 'virtual-card-v1';
  private readonly logger = new Logger(VirtualCardsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly config: AppConfig,
    private readonly cardsRepo: CardsRepository,
  ) {}

  /**
   * Provisiona una tarjeta virtual nueva para el usuario en el dispositivo dado.
   * Si ya existe una para ese device, se reutiliza (idempotente).
   */
  async provision(input: {
    userId: string;
    platform: 'android' | 'ios';
    deviceFingerprint: string;
  }) {
    const existing = await this.prisma.virtualCard.findFirst({
      where: { userId: input.userId, deviceFingerprint: input.deviceFingerprint, isActive: true },
      include: { card: true },
    });
    if (existing) return existing;

    // Crear Card subyacente del tipo apropiado
    const type = input.platform === 'android' ? CardType.VIRTUAL_HCE : CardType.VIRTUAL_QR;
    const card = await this.cardsRepo.create({
      type,
      status: CardStatus.ACTIVE,
      activatedAt: new Date(),
      alias: input.platform === 'android' ? 'Tarjeta virtual (NFC)' : 'Tarjeta virtual (QR)',
      user: { connect: { id: input.userId } },
    });

    const tokenizedId = this.crypto.randomToken(24);
    const virtualCard = await this.prisma.virtualCard.create({
      data: {
        userId: input.userId,
        cardId: card.id,
        tokenizedId,
        encryptionKeyId: 'env-default-v1', // referencia simbólica; en prod KMS keyId
        deviceFingerprint: input.deviceFingerprint,
        platform: input.platform,
      },
      include: { card: true },
    });

    this.logger.log(`Virtual card provisionada user=${input.userId} platform=${input.platform}`);
    return virtualCard;
  }

  /**
   * Emite un token cifrado nuevo y revoca el anterior (rotación).
   * Devuelve `{ token, expiresAt }` listo para mostrarse como QR / cargar en HCE.
   */
  async issueToken(virtualCardId: string, userId: string) {
    const vc = await this.prisma.virtualCard.findUnique({ where: { id: virtualCardId } });
    if (!vc) throw new NotFoundException('Tarjeta virtual no encontrada');
    if (vc.userId !== userId) throw new ForbiddenException('No es tu tarjeta virtual');
    if (!vc.isActive) throw new BadRequestException('Tarjeta virtual revocada');

    const ttl = this.config.get('VIRTUAL_CARD_TOKEN_TTL');
    const expiresAt = new Date(Date.now() + ttl * 1000);
    const newRotation = vc.rotationCount + 1;

    const payload = JSON.stringify({
      vid: vc.id,
      cid: vc.cardId,
      uid: vc.userId,
      rot: newRotation,
      exp: Math.floor(expiresAt.getTime() / 1000),
      dfp: vc.deviceFingerprint?.slice(0, 16), // sólo parte para reducir tamaño
    });
    const token = this.crypto.encrypt(payload, VirtualCardsService.TOKEN_AAD);

    await this.prisma.virtualCard.update({
      where: { id: vc.id },
      data: {
        rotationCount: newRotation,
        currentTokenHash: this.crypto.sha256(token),
        tokenIssuedAt: new Date(),
        tokenExpiresAt: expiresAt,
      },
    });

    return { token, expiresAt: expiresAt.toISOString(), ttlSeconds: ttl };
  }

  /**
   * Decifra y valida un token virtual leído por el validador.
   * Devuelve el cardId asociado o lanza si falla la validación.
   */
  async resolveToken(token: string): Promise<{ cardId: string; userId: string }> {
    let plaintext: string;
    try {
      plaintext = this.crypto.decrypt(token, VirtualCardsService.TOKEN_AAD);
    } catch {
      throw new BadRequestException('Token virtual inválido o corrupto');
    }
    const data = JSON.parse(plaintext) as {
      vid: string;
      cid: string;
      uid: string;
      exp: number;
      rot: number;
    };
    if (data.exp * 1000 < Date.now()) {
      throw new BadRequestException('Token virtual expirado');
    }

    const vc = await this.prisma.virtualCard.findUnique({ where: { id: data.vid } });
    if (!vc || !vc.isActive) throw new BadRequestException('Tarjeta virtual revocada');
    if (vc.rotationCount !== data.rot) {
      throw new BadRequestException('Token virtual reemplazado por rotación');
    }
    if (vc.currentTokenHash !== this.crypto.sha256(token)) {
      throw new BadRequestException('Token virtual no coincide con la rotación activa');
    }

    return { cardId: data.cid, userId: data.uid };
  }

  async revoke(virtualCardId: string, userId: string) {
    const vc = await this.prisma.virtualCard.findUnique({ where: { id: virtualCardId } });
    if (!vc || vc.userId !== userId) throw new NotFoundException('No encontrada');
    await this.prisma.virtualCard.update({
      where: { id: virtualCardId },
      data: { isActive: false, currentTokenHash: null },
    });
  }
}
