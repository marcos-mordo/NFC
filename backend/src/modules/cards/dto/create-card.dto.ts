import { ApiProperty } from '@nestjs/swagger';
import { CardType, ChipType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';

/**
 * Alta de tarjeta. Usado por el admin (alta masiva o individual) y por la
 * app del usuario (al activar una virtual).
 *
 *  - `uid`: UID hex del chip físico. Obligatorio para `PHYSICAL_NFC`.
 *  - `userId`: si se omite, queda sin asignar (pool del operador).
 */
export class CreateCardDto {
  @ApiProperty({ enum: CardType })
  @IsEnum(CardType)
  type!: CardType;

  @ApiProperty({ required: false, description: 'UID hexadecimal del chip (sin separadores)' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9A-F]{8,40}$/i)
  uid?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  serialNumber?: string;

  @ApiProperty({ required: false, enum: ChipType })
  @IsOptional()
  @IsEnum(ChipType)
  chipType?: ChipType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 60)
  alias?: string;
}
