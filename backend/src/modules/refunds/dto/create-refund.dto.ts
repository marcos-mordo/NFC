import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class CreateRefundDto {
  @ApiProperty({
    required: false,
    description: 'Importe a reembolsar en céntimos. Omitido = reembolso total.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  amountCents?: number;

  @ApiProperty({ required: false, example: 'Cobro duplicado por error de cliente' })
  @IsOptional()
  @IsString()
  @Length(3, 500)
  reason?: string;
}
