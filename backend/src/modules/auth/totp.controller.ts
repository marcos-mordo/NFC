import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from './decorators/current-user.decorator';
import { Audit } from '../audit/decorators/audit.decorator';
import { TotpService } from './totp.service';
import { TotpCodeDto } from './dto/verification.dto';

/**
 * Endpoints de gestión de 2FA TOTP para administradores autenticados.
 *
 * Flujo:
 *  1. POST /admin/2fa/setup → devuelve QR + secret (mostrar UNA vez al admin)
 *  2. Admin escanea con Authenticator
 *  3. POST /admin/2fa/enable { code } → activa 2FA (verifica que el escaneo funcionó)
 *  4. POST /admin/2fa/disable { code } → requiere código válido para desactivar
 */
@ApiTags('admin-auth')
@ApiBearerAuth('JWT')
@Controller({ path: 'admin/2fa', version: '1' })
export class TotpController {
  constructor(private readonly totp: TotpService) {}

  @Post('setup')
  @ApiOperation({ summary: 'Genera secret + QR para escanear en Authenticator' })
  setup(@CurrentUser('id') adminId: string) {
    return this.totp.setup(adminId);
  }

  @Post('enable')
  @Audit({ action: 'TWO_FA_ENABLED', resource: 'admin' })
  @ApiOperation({
    summary: 'Activa 2FA y devuelve 10 backup codes plaintext (mostrar UNA VEZ)',
  })
  enable(@CurrentUser('id') adminId: string, @Body() dto: TotpCodeDto) {
    return this.totp.enable(adminId, dto.code);
  }

  @Post('backup-codes/regenerate')
  @Audit({ action: 'TWO_FA_ENABLED', resource: 'admin' })
  @ApiOperation({
    summary: 'Regenera los backup codes — invalida los anteriores',
  })
  regenerate(@CurrentUser('id') adminId: string, @Body() dto: TotpCodeDto) {
    return this.totp.regenerateBackupCodes(adminId, dto.code);
  }

  @Post('disable')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: 'TWO_FA_DISABLED', resource: 'admin' })
  @ApiOperation({ summary: 'Desactiva 2FA (exige código TOTP válido)' })
  disable(@CurrentUser('id') adminId: string, @Body() dto: TotpCodeDto) {
    return this.totp.disable(adminId, dto.code);
  }
}
