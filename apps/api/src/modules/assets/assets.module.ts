import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { AssetsController } from './assets.controller';

@Module({ imports: [AuthModule, DatabaseModule], controllers: [AssetsController] })
export class AssetsModule {}
