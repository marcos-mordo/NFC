import { ApiProperty } from '@nestjs/swagger';
import { IsJWT } from 'class-validator';

/**
 * Renovación de tokens. El cliente envía su refresh actual; el backend lo
 * rota (revoca el actual + emite uno nuevo) y devuelve la pareja nueva.
 */
export class RefreshDto {
  @ApiProperty({ description: 'Refresh token JWT recibido en el último login/refresh' })
  @IsJWT()
  refreshToken!: string;
}
