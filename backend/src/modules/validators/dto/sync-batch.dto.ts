import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Matches,
  ValidateNested,
} from 'class-validator';

/**
 * Una entrada en el lote de sincronización offline.
 *
 *  - `localId` es el UUID que el validador asignó al viaje cuando lo encoló
 *    sin red. Se usa también como `idempotencyKey` — si el lote llega dos
 *    veces, el backend descarta duplicados.
 *  - `boardedAt` es el timestamp local del validador. El backend lo respeta
 *    para reconstruir la cronología del viaje.
 *  - `uid` o `virtualToken` siguen la misma regla que `board`: exactamente uno.
 */
export class OfflineTripDto {
  @ApiProperty({ example: '8a7b6c5d-4e3f-2a1b-9c8d-7e6f5a4b3c2d' })
  @IsString()
  @Length(8, 80)
  localId!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9A-F]{8,40}$/i)
  uid?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  virtualToken?: string;

  @ApiProperty({ example: '2026-05-26T08:14:00.000Z' })
  @IsDateString()
  boardedAt!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsLatitude()
  lat?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsLongitude()
  lng?: number;
}

export class SyncBatchDto {
  @ApiProperty({ type: [OfflineTripDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => OfflineTripDto)
  trips!: OfflineTripDto[];
}

export class SyncBatchResultDto {
  @ApiProperty({ type: [String], description: 'localIds aplicados con éxito' })
  applied!: string[];

  @ApiProperty({ type: [String], description: 'localIds rechazados (con motivo)' })
  rejected!: { localId: string; reason: string }[];

  @ApiProperty({ type: [String], description: 'localIds ya procesados anteriormente' })
  duplicated!: string[];
}
