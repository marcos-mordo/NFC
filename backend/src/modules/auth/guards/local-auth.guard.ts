import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Activa la estrategia local en endpoints de login email+password. */
@Injectable()
export class LocalAuthGuard extends AuthGuard('local') {}
