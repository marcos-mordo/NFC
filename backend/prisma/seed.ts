/**
 * Seed inicial del proyecto NFC Transporte.
 * Ejecutable con: pnpm prisma:seed
 *
 * Crea:
 *  - Permisos base del RBAC
 *  - Admin super_admin de desarrollo (admin@elpuerto.local / Admin1234!)
 *  - Usuario de prueba con tarjeta física + balance
 *  - Planes tarifarios básicos
 *  - 1 línea de ejemplo con 1 ruta y 4 paradas
 */
import { AdminRole, Prisma, PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const PERMISSIONS: Array<{ code: string; resource: string; action: string; description: string }> = [
  { code: 'users:read', resource: 'users', action: 'read', description: 'Listar y ver usuarios' },
  { code: 'users:write', resource: 'users', action: 'write', description: 'Crear/editar usuarios' },
  { code: 'users:delete', resource: 'users', action: 'delete', description: 'Borrar (soft-delete) usuarios' },
  { code: 'cards:read', resource: 'cards', action: 'read', description: 'Listar tarjetas' },
  { code: 'cards:write', resource: 'cards', action: 'write', description: 'Asignar/modificar tarjetas' },
  { code: 'cards:block', resource: 'cards', action: 'block', description: 'Bloquear/desbloquear tarjetas' },
  { code: 'recharges:manual', resource: 'recharges', action: 'manual', description: 'Hacer recargas manuales' },
  { code: 'transactions:read', resource: 'transactions', action: 'read', description: 'Ver historial de transacciones' },
  { code: 'transactions:refund', resource: 'transactions', action: 'refund', description: 'Emitir reembolsos' },
  { code: 'fleet:read', resource: 'fleet', action: 'read', description: 'Ver flota y validadores' },
  { code: 'fleet:write', resource: 'fleet', action: 'write', description: 'Editar flota y validadores' },
  { code: 'lines:write', resource: 'lines', action: 'write', description: 'Editar líneas, rutas y paradas' },
  { code: 'incidents:read', resource: 'incidents', action: 'read', description: 'Ver incidencias' },
  { code: 'incidents:resolve', resource: 'incidents', action: 'resolve', description: 'Resolver incidencias' },
  { code: 'audit:read', resource: 'audit', action: 'read', description: 'Ver logs de auditoría' },
  { code: 'reports:export', resource: 'reports', action: 'export', description: 'Exportar reportes (CSV/PDF)' },
  { code: 'admins:write', resource: 'admins', action: 'write', description: 'Gestionar otros admins' },
  { code: 'stats:read', resource: 'stats', action: 'read', description: 'Ver estadísticas operativas' },
  { code: 'notifications:send', resource: 'notifications', action: 'send', description: 'Enviar notificaciones manuales' },
];

async function seedPermissions(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (const p of PERMISSIONS) {
    const created = await prisma.permission.upsert({
      where: { code: p.code },
      update: { description: p.description },
      create: p,
    });
    map.set(p.code, created.id);
  }
  return map;
}

async function seedSuperAdmin(permissionIds: Map<string, string>): Promise<void> {
  const email = 'admin@elpuerto.local';
  const passwordHash = await argon2.hash('Admin1234!', { type: argon2.argon2id });

  const admin = await prisma.admin.upsert({
    where: { email },
    update: { passwordHash, role: AdminRole.SUPER_ADMIN, isActive: true },
    create: {
      email,
      passwordHash,
      firstName: 'Super',
      lastName: 'Admin',
      role: AdminRole.SUPER_ADMIN,
      isActive: true,
    },
  });

  // super_admin tiene todos los permisos
  for (const permissionId of permissionIds.values()) {
    await prisma.adminPermission.upsert({
      where: { adminId_permissionId: { adminId: admin.id, permissionId } },
      update: {},
      create: { adminId: admin.id, permissionId },
    });
  }
  // eslint-disable-next-line no-console
  console.log(`✅ Super admin: ${email} / Admin1234!`);
}

async function seedTestUser(): Promise<void> {
  const email = 'usuario@test.local';
  const passwordHash = await argon2.hash('Usuario1234!', { type: argon2.argon2id });

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      passwordHash,
      firstName: 'Juan',
      lastName: 'Pérez',
      phone: '+34600111222',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      acceptedTermsAt: new Date(),
      acceptedPrivacyAt: new Date(),
    },
  });

  const card = await prisma.card.upsert({
    where: { uid: '04A1B2C3D4E5F6' },
    update: {},
    create: {
      userId: user.id,
      type: 'PHYSICAL_NFC',
      status: 'ACTIVE',
      uid: '04A1B2C3D4E5F6',
      serialNumber: 'EPS-00000001',
      chipType: 'MIFARE_DESFIRE',
      alias: 'Mi tarjeta',
      issuedAt: new Date(),
      activatedAt: new Date(),
    },
  });

  await prisma.balance.upsert({
    where: { cardId: card.id },
    update: {},
    create: { cardId: card.id, amountCents: 1500 }, // 15,00 €
  });

  // eslint-disable-next-line no-console
  console.log(`✅ Usuario de prueba: ${email} / Usuario1234! (saldo 15,00 €)`);
}

async function seedFarePlans(): Promise<void> {
  const plans: Prisma.FarePlanCreateInput[] = [
    {
      code: 'TRIP_NORMAL',
      name: 'Viaje sencillo',
      description: 'Pago por viaje sin bono',
      priceCents: 130,
      tripsIncluded: 1,
    },
    {
      code: 'BONO_10',
      name: 'Bono 10 viajes',
      description: '10 viajes válidos durante 60 días',
      priceCents: 1000,
      tripsIncluded: 10,
      validityDays: 60,
    },
    {
      code: 'BONO_30D',
      name: 'Bono mensual',
      description: 'Viajes ilimitados durante 30 días',
      priceCents: 3500,
      validityDays: 30,
    },
  ];

  for (const plan of plans) {
    await prisma.farePlan.upsert({
      where: { code: plan.code },
      update: { priceCents: plan.priceCents, name: plan.name, description: plan.description },
      create: plan,
    });
  }
  // eslint-disable-next-line no-console
  console.log(`✅ Planes tarifarios: ${plans.map((p) => p.code).join(', ')}`);
}

async function seedNetwork(): Promise<void> {
  const line = await prisma.line.upsert({
    where: { code: 'L1' },
    update: {},
    create: {
      code: 'L1',
      name: 'Centro ↔ Playa Valdelagrana',
      color: '#1e88e5',
    },
  });

  const route = await prisma.route.create({
    data: {
      lineId: line.id,
      direction: 'FORWARD',
      name: 'Centro → Valdelagrana',
      stops: {
        create: [
          { code: 'L1-01', name: 'Plaza de las Galeras', lat: 36.5993, lng: -6.2336, sequence: 1 },
          { code: 'L1-02', name: 'Estación de Tren',    lat: 36.5942, lng: -6.2300, sequence: 2 },
          { code: 'L1-03', name: 'Hospital Santa María', lat: 36.6051, lng: -6.2255, sequence: 3 },
          { code: 'L1-04', name: 'Playa Valdelagrana',   lat: 36.5750, lng: -6.2105, sequence: 4 },
        ],
      },
    },
  });

  // eslint-disable-next-line no-console
  console.log(`✅ Línea L1 con ruta ${route.name} y 4 paradas`);
}

async function main(): Promise<void> {
  // eslint-disable-next-line no-console
  console.log('🌱 Seeding base de datos...');
  const perms = await seedPermissions();
  await seedSuperAdmin(perms);
  await seedTestUser();
  await seedFarePlans();
  await seedNetwork();
  // eslint-disable-next-line no-console
  console.log('🎉 Seed completado');
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('❌ Seed falló:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
