import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { VerificationService } from './verification.service';
import {
  ConfirmTokenDto,
  RequestPasswordResetDto,
  ResetPasswordDto,
} from './dto/verification.dto';

/**
 * Endpoints de verificación y reset. Rate limit reforzado: estos son los
 * vectores típicos de ataque (email bombing, enumeration).
 */
@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class VerificationController {
  constructor(private readonly verification: VerificationService) {}

  @ApiBearerAuth('JWT')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('email/send-verification')
  @ApiOperation({ summary: 'Reenviar email de verificación al usuario autenticado' })
  resend(@CurrentUser('id') userId: string, @Req() req: Request) {
    return this.verification.sendEmailVerification(userId, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('email/verify')
  @ApiOperation({ summary: 'Confirmar email con token recibido por correo' })
  confirm(@Body() dto: ConfirmTokenDto) {
    return this.verification.confirmEmail(dto.token);
  }

  @Public()
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('password/forgot')
  @ApiOperation({
    summary: 'Solicitar email de recuperación de contraseña (siempre 204 — no revela existencia)',
  })
  forgot(@Body() dto: RequestPasswordResetDto, @Req() req: Request) {
    return this.verification.requestPasswordReset(dto.email, {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('password/reset')
  @ApiOperation({ summary: 'Aplicar nueva contraseña presentando token válido' })
  reset(@Body() dto: ResetPasswordDto) {
    return this.verification.resetPassword(dto.token, dto.newPassword);
  }
}
