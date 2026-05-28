import { ApiProperty } from '@nestjs/swagger';
import { IncidentStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';

export class ResolveIncidentDto {
  @ApiProperty({ enum: ['RESOLVED', 'REJECTED', 'CLOSED', 'IN_REVIEW'] })
  @IsEnum(IncidentStatus)
  status!: IncidentStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 2000)
  resolutionNotes?: string;
}
