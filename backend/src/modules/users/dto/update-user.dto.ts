import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

/** Datos editables por el propio usuario en su perfil. */
export class UpdateUserDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(2, 100)
  firstName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(2, 100)
  lastName?: string;

  @ApiProperty({ required: false, example: '+34600111222' })
  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9 ]{7,30}$/)
  phone?: string;

  @ApiProperty({ required: false, example: 'es-ES' })
  @IsOptional()
  @IsString()
  @Length(2, 10)
  locale?: string;

  @ApiProperty({ required: false, description: 'Token FCM/APNs del dispositivo' })
  @IsOptional()
  @IsString()
  pushToken?: string;
}
