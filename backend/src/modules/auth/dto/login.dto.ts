import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

/**
 * Login email + password para usuarios finales.
 * El backend devuelve `accessToken` + `refreshToken`.
 *
 * `deviceId` es opcional pero recomendado: permite revocar todos los refresh
 * tokens de un dispositivo perdido sin tocar los demás.
 */
export class LoginDto {
  @ApiProperty({ example: 'usuario@test.local' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Usuario1234!' })
  @IsString()
  @Length(1, 128)
  password!: string;

  @ApiProperty({
    required: false,
    description: 'Identificador del dispositivo (UUID generado por la app y persistido)',
    example: '8a7b6c5d-4e3f-2a1b-9c8d-7e6f5a4b3c2d',
  })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  deviceId?: string;
}
