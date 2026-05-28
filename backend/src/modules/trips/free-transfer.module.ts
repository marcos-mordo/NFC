import { Global, Module } from '@nestjs/common';
import { FreeTransferService } from './free-transfer.service';

/**
 * Aislado en su propio módulo (global) para que `ValidatorsModule` y
 * `TripsModule` puedan inyectarlo sin depender uno de otro.
 */
@Global()
@Module({
  providers: [FreeTransferService],
  exports: [FreeTransferService],
})
export class FreeTransferModule {}
