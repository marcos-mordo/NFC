import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

/**
 * UID leído por la app móvil al acercar la tarjeta física al móvil.
 * El backend valida el UID y devuelve la `Card` asociada (si existe).
 */
export class ScanUidDto {
  @ApiProperty({ example: '04A1B2C3D4E5F6', description: 'UID hex sin separadores' })
  @IsString()
  @Matches(/^[0-9A-F]{8,40}$/i, {
    message: 'UID debe ser hexadecimal entre 8 y 40 caracteres',
  })
  uid!: string;
}
