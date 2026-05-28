import { ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsOptional, IsString, IsUUID, Matches } from 'class-validator';

/**
 * Petición de "subir al bus" emitida por un validador. Acepta:
 *   - `uid` (tarjeta física), o
 *   - `virtualToken` (HCE Android o QR iOS cifrado)
 *
 * Validación de cuál se usa: exactamente uno debe venir. La capa de servicio
 * lo valida con XOR en runtime.
 */
export class BoardDto {
  @ApiProperty({ required: false, example: '04A1B2C3D4E5F6' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9A-F]{8,40}$/i)
  uid?: string;

  @ApiProperty({ required: false, description: 'Token cifrado de tarjeta virtual' })
  @IsOptional()
  @IsString()
  virtualToken?: string;

  @ApiProperty()
  @IsUUID()
  validatorId!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsLongitude()
  lng?: number;
}
