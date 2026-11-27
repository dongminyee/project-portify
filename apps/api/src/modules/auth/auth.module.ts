import { JwtModule } from '@nestjs/jwt';
import { jwtOptions } from './auth.config';
import { SessionService } from './session.service';
import { AccessGuard } from './access.guard';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthRequestGuard } from './auth-request.guard';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({ imports: [DatabaseModule, JwtModule.registerAsync({ useFactory: jwtOptions }), ThrottlerModule.forRoot([{ ttl: 60_000, limit: 30 }])], controllers: [AuthController], providers: [AuthService, AuthRequestGuard, SessionService, AccessGuard], exports: [AccessGuard, SessionService] })
export class AuthModule {}
