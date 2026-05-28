import { ApiProperty } from '@nestjs/swagger';
import { IsLatitude, IsLongitude, IsOptional, IsString, Matches } from 'class-validator';

/**
 * Boarding desde un validador físico.
 * Acepta `uid` (tarjeta física) o `virtualToken` (HCE/QR) — exactamente uno.
 *
 * El `validatorId` se infiere del token de servicio — no se acepta en el body
 * para evitar que un validador suplante a otro.
 */
export class ValidatorBoardDto {
  @ApiProperty({ required: false, example: '04A1B2C3D4E5F6' })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9A-F]{8,40}$/i)
  uid?: string;

  @ApiProperty({ required: false, description: 'Token cifrado HCE / QR' })
  @IsOptional()
  @IsString()
  virtualToken?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsLongitude()
  lng?: number;
}
