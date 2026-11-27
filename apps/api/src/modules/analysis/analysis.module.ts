import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { MarketDataModule } from '../market-data/market-data.module';
import { ValuationService } from './valuation.service';
import { HoldingsController } from './holdings.controller';
import { HoldingsService } from './holdings.service';

@Module({
  imports: [AuthModule, DatabaseModule, MarketDataModule],
  controllers: [HoldingsController],
  providers: [HoldingsService, ValuationService],
})
export class AnalysisModule {}
