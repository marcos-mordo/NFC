import { ApiProperty } from '@nestjs/swagger';
import { IncidentSeverity } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, IsUUID, Length } from 'class-validator';

/**
 * Categorías cerradas para clasificar incidencias y poder reportar por tipo.
 * Si necesitas categorías personalizables del admin, mover a tabla `incident_categories`.
 */
export const INCIDENT_CATEGORIES = [
  'payment',
  'card_lost',
  'card_blocked',
  'card_stolen',
  'validator_broken',
  'fraud',
  'refund_request',
  'general_complaint',
  'suggestion',
  'other',
] as const;
export type IncidentCategory = (typeof INCIDENT_CATEGORIES)[number];

export class CreateIncidentDto {
  @ApiProperty({ enum: INCIDENT_CATEGORIES })
  @IsIn(INCIDENT_CATEGORIES as unknown as string[])
  category!: IncidentCategory;

  @ApiProperty({ enum: IncidentSeverity, required: false, default: 'LOW' })
  @IsOptional()
  @IsEnum(IncidentSeverity)
  severity?: IncidentSeverity;

  @ApiProperty({ example: 'No me cargó el bono mensual' })
  @IsString()
  @Length(5, 200)
  title!: string;

  @ApiProperty({ example: 'Pagué 35€ ayer pero la app sigue marcando 0 viajes restantes' })
  @IsString()
  @Length(10, 2000)
  description!: string;

  @ApiProperty({ required: false, description: 'Tarjeta relacionada (si aplica)' })
  @IsOptional()
  @IsUUID()
  cardId?: string;

  @ApiProperty({ required: false, description: 'Viaje relacionado (si aplica)' })
  @IsOptional()
  @IsUUID()
  tripId?: string;
}
