import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import type { User } from '@prisma/client';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedActor } from './types/jwt-payload.type';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { GoogleAuthGuard } from './guards/google-auth.guard';
import { AppleAuthGuard } from './guards/apple-auth.guard';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { TokensDto } from './dto/tokens.dto';
import { IdTokenLoginDto } from './dto/id-token-login.dto';

/**
 * Endpoints de autenticación para usuarios finales (app móvil).
 *
 * Rate limit reforzado en login/register/refresh: 10 intentos / 60s por IP.
 * El guard global Throttler aplica el límite por defecto al resto.
 */
@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly tokenService: TokenService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({ summary: 'Registrar usuario nuevo (email + password)' })
  @ApiResponse({ status: 201 })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Public()
  @UseGuards(LocalAuthGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Login email + password' })
  @ApiResponse({ status: 200, type: TokensDto })
  async login(@Req() req: Request & { user: User }, @Body() dto: LoginDto): Promise<TokensDto> {
    return this.authService.login(req.user, {
      deviceId: dto.deviceId,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Rotar tokens (refresh)' })
  @ApiResponse({ status: 200, type: TokensDto })
  refresh(@Body() dto: RefreshDto, @Req() req: Request): Promise<TokensDto> {
    return this.tokenService.rotateRefreshToken(dto.refreshToken, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
  }

  @ApiBearerAuth('JWT')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout')
  @ApiOperation({ summary: 'Logout del dispositivo actual (revoca el refresh recibido)' })
  async logout(@Body() dto: RefreshDto): Promise<void> {
    // Decodificamos sólo para extraer el jti — la verificación de firma
    // ya la hizo TokenService.rotate cuando se renueve. Aquí permitimos revocar
    // tokens expirados también (logout siempre debe funcionar).
    const decoded = this.decodeJtiUnsafe(dto.refreshToken);
    if (decoded) await this.authService.logout(decoded);
  }

  @ApiBearerAuth('JWT')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Post('logout-all')
  @ApiOperation({ summary: 'Cerrar sesión en todos los dispositivos' })
  logoutAll(@CurrentUser('id') userId: string) {
    return this.authService.logoutAll(userId);
  }

  @ApiBearerAuth('JWT')
  @Get('me')
  @ApiOperation({ summary: 'Devuelve el actor autenticado' })
  me(@CurrentUser() user: AuthenticatedActor): AuthenticatedActor {
    return user;
  }

  // ---- Login móvil con id_token nativo ----
  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('oauth/exchange')
  @ApiOperation({ summary: 'Exchange id_token de Google/Apple (sign-in nativo móvil)' })
  @ApiResponse({ status: 200, type: TokensDto })
  async oauthExchange(@Body() dto: IdTokenLoginDto, @Req() req: Request): Promise<TokensDto> {
    return this.authService.loginWithIdToken({
      provider: dto.provider,
      idToken: dto.idToken,
      deviceId: dto.deviceId,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
  }

  // ---- OAuth Google (redirección web — para admin u otros web flows) ----
  @Public()
  @UseGuards(GoogleAuthGuard)
  @Get('google')
  @ApiOperation({ summary: 'Inicia OAuth con Google (redirección)' })
  googleStart() {
    // Passport hace el redirect automáticamente
  }

  @Public()
  @UseGuards(GoogleAuthGuard)
  @Get('google/callback')
  @ApiOperation({ summary: 'Callback de Google OAuth' })
  async googleCallback(@Req() req: Request & { user: User }) {
    return this.authService.login(req.user, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
  }

  // ---- OAuth Apple ----
  @Public()
  @UseGuards(AppleAuthGuard)
  @Get('apple')
  @ApiOperation({ summary: 'Inicia Sign in with Apple' })
  appleStart() {}

  @Public()
  @UseGuards(AppleAuthGuard)
  @Post('apple/callback')
  @ApiOperation({ summary: 'Callback de Apple Sign In' })
  async appleCallback(@Req() req: Request & { user: User }) {
    return this.authService.login(req.user, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });
  }

  private decodeJtiUnsafe(token: string): string | null {
    try {
      const [, payloadB64] = token.split('.');
      const json = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
        jti?: string;
      };
      return json.jti ?? null;
    } catch {
      return null;
    }
  }
}
