import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CardStatus, CardType } from '@prisma/client';
import { NFC_OPERATOR, NfcOperatorPort } from '@/shared/ports/nfc-operator.port';
import { CardsRepository } from './cards.repository';
import type { CreateCardDto } from './dto/create-card.dto';
import type { BlockCardDto } from './dto/block-card.dto';

/**
 * Servicio de tarjetas físicas y soporte para virtuales.
 *
 * Reglas:
 *  - Crear tarjeta `PHYSICAL_NFC` exige `uid` y se valida contra `NfcOperatorPort.validateUid`.
 *    El UID se almacena siempre en MAYÚSCULAS para coincidir con la salida de los lectores.
 *  - Asignación de tarjeta a usuario: idempotente; si ya está asignada a otro, rechaza.
 *  - Bloqueo: marca status BLOCKED + registra motivo + timestamp. La validación
 *    en el bus consultará este status antes de aceptar el viaje.
 */
@Injectable()
export class CardsService {
  constructor(
    private readonly repo: CardsRepository,
    @Inject(NFC_OPERATOR) private readonly nfc: NfcOperatorPort,
  ) {}

  async create(dto: CreateCardDto) {
    if (dto.type === CardType.PHYSICAL_NFC) {
      if (!dto.uid) throw new BadRequestException('Las tarjetas físicas requieren UID');
      const check = await this.nfc.validateUid(dto.uid);
      if (!check.valid) throw new BadRequestException('UID NFC inválido o no reconocido');
      dto.chipType = dto.chipType ?? check.chipType;
    }
    return this.repo.create({
      type: dto.type,
      status: dto.userId ? CardStatus.ACTIVE : CardStatus.PENDING_ACTIVATION,
      uid: dto.uid?.toUpperCase(),
      serialNumber: dto.serialNumber,
      chipType: dto.chipType,
      alias: dto.alias,
      activatedAt: dto.userId ? new Date() : null,
      ...(dto.userId ? { user: { connect: { id: dto.userId } } } : {}),
    });
  }

  async listMine(userId: string) {
    return this.repo.listByUserId(userId);
  }

  async scanUid(uid: string) {
    const card = await this.repo.findByUid(uid);
    if (!card) throw new NotFoundException('UID no registrado');
    return card;
  }

  async getById(id: string, actor?: { id: string; kind: 'user' | 'admin' }) {
    const card = await this.repo.findById(id);
    if (!card) throw new NotFoundException('Tarjeta no encontrada');
    if (actor && actor.kind === 'user' && card.userId !== actor.id) {
      throw new ForbiddenException('No tienes acceso a esta tarjeta');
    }
    return card;
  }

  async block(id: string, dto: BlockCardDto) {
    const card = await this.repo.findById(id);
    if (!card) throw new NotFoundException('Tarjeta no encontrada');
    if (card.status === CardStatus.BLOCKED) {
      return card;
    }
    return this.repo.update(id, {
      status: CardStatus.BLOCKED,
      blockedAt: new Date(),
      blockReason: dto.reason,
    });
  }

  async unblock(id: string) {
    return this.repo.update(id, {
      status: CardStatus.ACTIVE,
      blockedAt: null,
      blockReason: null,
    });
  }

  async assertOwnership(cardId: string, userId: string): Promise<void> {
    const card = await this.repo.findById(cardId);
    if (!card) throw new NotFoundException('Tarjeta no encontrada');
    if (card.userId !== userId) throw new ForbiddenException('Esta tarjeta no es tuya');
  }

  adminList(opts: { page: number; pageSize: number; q?: string; status?: string; type?: string }) {
    return this.repo.paginate(opts);
  }
}
