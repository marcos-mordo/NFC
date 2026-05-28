import { ApiProperty } from '@nestjs/swagger';

/** Pareja access + refresh con metadatos de expiración (en segundos). */
export class TokensDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;

  @ApiProperty({ description: 'Segundos hasta caducidad del access token' })
  accessTokenExpiresIn!: number;

  @ApiProperty({ description: 'Segundos hasta caducidad del refresh token' })
  refreshTokenExpiresIn!: number;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType!: 'Bearer';
}
