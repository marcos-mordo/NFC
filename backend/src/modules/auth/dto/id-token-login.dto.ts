import { ApiProperty } from '@nestjs/swagger';
import { AuthProvider } from '@prisma/client';
import { IsEnum, IsJWT, IsOptional, IsString, Length } from 'class-validator';

/**
 * Login móvil con id_token nativo de Google o Apple.
 * El móvil obtiene el id_token con el SDK nativo (`google_sign_in` o
 * `sign_in_with_apple`) y lo envía aquí — no hay redirección OAuth web.
 */
export class IdTokenLoginDto {
  @ApiProperty({ enum: AuthProvider, example: 'GOOGLE' })
  @IsEnum(AuthProvider)
  provider!: AuthProvider;

  @ApiProperty({ description: 'id_token JWT emitido por Google/Apple' })
  @IsJWT()
  idToken!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  deviceId?: string;
}
