import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '@/shared/prisma/prisma.service';
import { PasswordService } from '../auth/password.service';
import { TokenService } from '../auth/token.service';
import { UsersRepository } from './users.repository';
import type { UpdateUserDto } from './dto/update-user.dto';
import type { ChangePasswordDto } from './dto/change-password.dto';
import type { UserQueryDto } from './dto/user-query.dto';

/**
 * Lógica de usuarios finales.
 *
 *  - `me`: self-perfil.
 *  - `update`: actualización parcial validada.
 *  - `changePassword`: requiere current password + rehash + revoca refresh tokens del usuario.
 *  - `deleteSelf`: derecho al borrado RGPD. Soft-delete + revocación + anonimización.
 *  - `adminList`/`adminGet`: el panel los usa con `@Permissions('users:read')`.
 */
@Injectable()
export class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
  ) {}

  async me(userId: string) {
    const user = await this.repo.findById(userId);
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  async update(userId: string, dto: UpdateUserDto) {
    return this.repo.update(userId, dto);
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('La nueva contraseña debe ser distinta');
    }
    const user = await this.repo.findByIdWithSensitive(userId);
    if (!user || !user.passwordHash) throw new NotFoundException('Usuario no disponible');
    const ok = await this.passwords.verify(user.passwordHash, dto.currentPassword);
    if (!ok) throw new UnauthorizedException('Contraseña actual incorrecta');
    const newHash = await this.passwords.hash(dto.newPassword);
    await this.repo.update(userId, { passwordHash: newHash });
    // por seguridad: invalidar todas las sesiones activas del usuario
    await this.tokens.revokeAllForUser(userId);
  }

  async deleteSelf(userId: string): Promise<void> {
    await this.tokens.revokeAllForUser(userId);
    await this.repo.softDelete(userId);
  }

  // ---- Endpoints admin ----
  adminList(q: UserQueryDto) {
    return this.repo.list(q);
  }

  async adminGet(id: string) {
    const user = await this.repo.findById(id);
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  async adminSuspend(id: string, suspend: boolean): Promise<void> {
    await this.repo.update(id, { status: suspend ? 'SUSPENDED' : 'ACTIVE' });
    if (suspend) await this.tokens.revokeAllForUser(id);
  }

  cardsOf(userId: string) {
    return this.prisma.card.findMany({
      where: { userId },
      include: { balance: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  tripsOf(userId: string) {
    return this.prisma.trip.findMany({
      where: { userId },
      include: { line: { select: { code: true, name: true } } },
      orderBy: { boardedAt: 'desc' },
      take: 50,
    });
  }

  transactionsOf(userId: string) {
    return this.prisma.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
