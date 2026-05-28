import { Module } from '@nestjs/common';
import { CardsModule } from '../cards/cards.module';
import { VirtualCardsController } from './virtual-cards.controller';
import { VirtualCardsService } from './virtual-cards.service';

@Module({
  imports: [CardsModule],
  controllers: [VirtualCardsController],
  providers: [VirtualCardsService],
  exports: [VirtualCardsService],
})
export class VirtualCardsModule {}
