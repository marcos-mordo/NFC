import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

/**
 * Inicia una recarga desde la app móvil. El backend crea una intent de pago
 * en la pasarela y devuelve el `clientSecret` para que el SDK del cliente
 * (Stripe/Apple Pay/Google Pay) complete el pago. Al confirmarse vía webhook,
 * el saldo se actualiza automáticamente.
 *
 * Límites por seguridad/antifraude:
 *  - Mínimo 1€ (100 céntimos)
 *  - Máximo 200€ por recarga
 */
export class CreateRechargeDto {
  @ApiProperty({ example: '8a7b6c5d-4e3f-2a1b-9c8d-7e6f5a4b3c2d' })
  @IsUUID()
  cardId!: string;

  @ApiProperty({ example: 1000, description: 'Céntimos de euro' })
  @IsInt()
  @Min(100)
  @Max(20_000)
  amountCents!: number;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiProperty({ required: false, description: 'Idempotency key generada por el cliente (UUID v4)' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}
