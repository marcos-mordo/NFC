import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, Matches } from 'class-validator';

export class RequestPasswordResetDto {
  @ApiProperty({ example: 'usuario@test.local' })
  @IsEmail()
  email!: string;
}

export class ConfirmTokenDto {
  @ApiProperty({ description: 'Token recibido por email (base64url, 32 bytes)' })
  @IsString()
  @Length(20, 200)
  token!: string;
}

export class ResetPasswordDto extends ConfirmTokenDto {
  @ApiProperty({ minLength: 10 })
  @IsString()
  @Length(10, 128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/, {
    message: 'La contraseña debe incluir mayúscula, minúscula, dígito y símbolo',
  })
  newPassword!: string;
}

export class TotpCodeDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}
