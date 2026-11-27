import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { TargetAllocationsController } from './target-allocations.controller';
import { TargetAllocationsService } from './target-allocations.service';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [TargetAllocationsController],
  providers: [TargetAllocationsService],
})
export class TargetAllocationsModule {}
