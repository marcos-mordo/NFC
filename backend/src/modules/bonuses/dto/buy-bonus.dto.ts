import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsUUID, Length } from 'class-validator';

export class BuyBonusDto {
  @ApiProperty()
  @IsUUID()
  cardId!: string;

  @ApiProperty({ example: 'BONO_10' })
  @IsString()
  @Length(1, 40)
  farePlanCode!: string;
}
