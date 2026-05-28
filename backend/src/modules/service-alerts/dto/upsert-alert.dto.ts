import { ApiProperty } from '@nestjs/swagger';
import { ServiceAlertSeverity, ServiceAlertType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export class UpsertServiceAlertDto {
  @ApiProperty({ enum: ServiceAlertType })
  @IsEnum(ServiceAlertType)
  type!: ServiceAlertType;

  @ApiProperty({ enum: ServiceAlertSeverity, default: 'WARNING' })
  @IsOptional()
  @IsEnum(ServiceAlertSeverity)
  severity?: ServiceAlertSeverity;

  @ApiProperty({ example: 'Huelga 24h jueves' })
  @IsString()
  @Length(3, 200)
  title!: string;

  @ApiProperty({ example: 'Servicio reducido entre 10:00 y 14:00. Líneas L1 y L2 afectadas.' })
  @IsString()
  @Length(10, 4000)
  body!: string;

  @ApiProperty({ type: [String], required: false, description: 'IDs de líneas afectadas (vacío = toda la red)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID('all', { each: true })
  lineIds?: string[];

  @ApiProperty({ example: '2026-06-04T00:00:00Z' })
  @Type(() => Date)
  @IsDate()
  activeFrom!: Date;

  @ApiProperty({ required: false, example: '2026-06-05T00:00:00Z' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  activeUntil?: Date;
}
