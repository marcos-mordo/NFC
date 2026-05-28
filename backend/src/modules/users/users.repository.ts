import { Injectable } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '@/shared/prisma/prisma.service';
import type { UserQueryDto } from './dto/user-query.dto';

/**
 * Repositorio Users — única capa que toca Prisma para esta entidad.
 *
 * `safeSelect` evita devolver campos sensibles (passwordHash) salvo
 * cuando el caller los necesita explícitamente.
 */
@Injectable()
export class UsersRepository {
  static readonly safeSelect = {
    id: true,
    email: true,
    firstName: true,
    lastName: true,
    phone: true,
    status: true,
    locale: true,
    authProvider: true,
    emailVerifiedAt: true,
    lastLoginAt: true,
    createdAt: true,
    updatedAt: true,
  } satisfies Prisma.UserSelect;

  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: UsersRepository.safeSelect,
    });
  }

  findByIdWithSensitive(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async list(q: UserQueryDto) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(q.status ? { status: q.status } : {}),
      ...(q.q
        ? {
            OR: [
              { email: { contains: q.q, mode: 'insensitive' } },
              { firstName: { contains: q.q, mode: 'insensitive' } },
              { lastName: { contains: q.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: UsersRepository.safeSelect,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: q.page, pageSize: q.pageSize };
  }

  update(id: string, data: Prisma.UserUpdateInput) {
    return this.prisma.user.update({
      where: { id },
      data,
      select: UsersRepository.safeSelect,
    });
  }

  /** Soft-delete: marca `deletedAt`, anonimiza email, suspende. */
  async softDelete(id: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 'DELETED',
        email: `deleted-${id}@deleted.local`,
        passwordHash: null,
        pushToken: null,
        phone: null,
        dni: null,
      },
    });
  }
}
