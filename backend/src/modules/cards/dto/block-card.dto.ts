import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class BlockCardDto {
  @ApiProperty({ example: 'Tarjeta perdida en parada de bus' })
  @IsString()
  @Length(3, 500)
  reason!: string;
}
