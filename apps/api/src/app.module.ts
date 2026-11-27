import { TargetAllocationsModule } from './modules/target-allocations/target-allocations.module';
import { AnalysisModule } from './modules/analysis/analysis.module';
import { MarketDataModule } from './modules/market-data/market-data.module';
import { TransactionsModule } from './modules/transactions/transactions.module';
import { AssetsModule } from './modules/assets/assets.module';
import { PortfoliosModule } from './modules/portfolios/portfolios.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { Module } from '@nestjs/common';

@Module({ imports: [DatabaseModule, AuthModule, UsersModule, PortfoliosModule, AssetsModule, TransactionsModule, MarketDataModule, AnalysisModule, TargetAllocationsModule] })
export class AppModule {}
