import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { QuotesController } from './quotes.controller';
import { PriceHistoryService } from './price-history.service';
import { QuotesService } from './quotes.service';
import { TwelveDataProvider } from './twelve-data-provider';
import { QuoteProvider } from './quote-provider';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [QuotesController],
  providers: [QuotesService, PriceHistoryService, { provide: QuoteProvider, useFactory: () => {
    if (!process.env.TWELVE_DATA_API_KEY?.trim()) throw new Error('TWELVE_DATA_API_KEY is required');
    return new TwelveDataProvider();
  } }],
  exports: [QuoteProvider, QuotesService],
})
export class MarketDataModule {}
