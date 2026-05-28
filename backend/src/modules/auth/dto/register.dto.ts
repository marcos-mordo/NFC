import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';

/**
 * Datos para registrar un usuario final (no admin).
 *
 * Política de password (validación en regex):
 *  - mínimo 10 caracteres
 *  - al menos una mayúscula, una minúscula y un dígito
 *  - al menos un símbolo o número adicional
 *
 * RGPD: `acceptTerms` y `acceptPrivacy` son obligatorios. Se almacena el timestamp.
 */
export class RegisterDto {
  @ApiProperty({ example: 'juan.perez@gmail.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'P@ssw0rd-segura', minLength: 10 })
  @IsString()
  @Length(10, 128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/, {
    message:
      'La contraseña debe tener al menos una mayúscula, una minúscula, un dígito y un símbolo',
  })
  password!: string;

  @ApiProperty({ example: 'Juan' })
  @IsString()
  @Length(2, 100)
  firstName!: string;

  @ApiProperty({ example: 'Pérez' })
  @IsString()
  @Length(2, 100)
  lastName!: string;

  @ApiProperty({ example: '+34600111222', required: false })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9 ]{7,30}$/)
  phone?: string;

  @ApiProperty({ example: '1990-05-12', required: false })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  acceptTerms!: boolean;

  @ApiProperty({ example: true })
  @IsBoolean()
  acceptPrivacy!: boolean;
}
