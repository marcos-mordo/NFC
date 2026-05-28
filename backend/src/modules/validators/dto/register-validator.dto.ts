import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, Length } from 'class-validator';

/**
 * Alta de un validador desde el panel admin.
 *
 * Tras crear, el backend devuelve el `serviceToken` plaintext UNA SOLA VEZ —
 * el admin tiene que copiarlo al validador (vía QR de provisioning o tecleado
 * manual). Después solo se guarda el hash en BD.
 */
export class RegisterValidatorDto {
  @ApiProperty({ example: 'VAL-EPS-0001' })
  @IsString()
  @Length(3, 60)
  serialNumber!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  vehicleId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  lineId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 40)
  firmwareVersion?: string;
}

export class RotateTokenDto {
  @ApiProperty({ required: false, description: 'Razón documentada del rotado (auditoría)' })
  @IsOptional()
  @IsString()
  @Length(1, 200)
  reason?: string;
}
