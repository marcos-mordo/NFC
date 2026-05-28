import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length, Matches } from 'class-validator';

/**
 * Login del panel administrativo. Separado del flujo de usuario final:
 *  - tabla distinta (`admins`)
 *  - emite tokens con `kind: 'admin'`
 *  - admite TOTP 2FA cuando está habilitado en el admin
 */
export class AdminLoginDto {
  @ApiProperty({ example: 'admin@elpuerto.local' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Admin1234!' })
  @IsString()
  @Length(1, 128)
  password!: string;

  @ApiProperty({ required: false, example: '123456', description: 'Código TOTP de 6 dígitos si el admin tiene 2FA activado' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/)
  totp?: string;
}
