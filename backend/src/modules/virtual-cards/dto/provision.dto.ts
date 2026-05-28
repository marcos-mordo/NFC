import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Length } from 'class-validator';

export class ProvisionVirtualCardDto {
  @ApiProperty({ enum: ['android', 'ios'] })
  @IsIn(['android', 'ios'])
  platform!: 'android' | 'ios';

  @ApiProperty({
    description: 'Huella generada por la app: hash estable del dispositivo (SafetyNet/DeviceCheck + UUID local)',
  })
  @IsString()
  @Length(8, 120)
  deviceFingerprint!: string;
}
