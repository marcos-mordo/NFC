import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

/**
 * Recarga manual ejecutada por un administrador (en oficina, devolución, cortesía, etc.).
 * Crea Transaction `ADJUSTMENT_CREDIT` y queda en `recharge_history` con `manualByAdminId`.
 */
export class ManualRechargeDto {
  @ApiProperty()
  @IsUUID()
  cardId!: string;

  @ApiProperty({ example: 500, description: 'Céntimos' })
  @IsInt()
  @Min(1)
  @Max(100_000)
  amountCents!: number;

  @ApiProperty({ required: false, example: 'Cortesía por incidencia validador en L2' })
  @IsOptional()
  @IsString()
  notes?: string;
}
