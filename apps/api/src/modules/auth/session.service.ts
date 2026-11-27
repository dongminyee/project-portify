import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { serialize } from 'cookie';
import { PrismaService } from '../../database/prisma.service';
import { ACCESS_COOKIE, ACCESS_SECONDS, REFRESH_COOKIE, SESSION_SECONDS } from './auth.config';
import type { RegisteredUser } from './auth.service';

function refreshHash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function sessionCookies(access: string, refresh: string, accessAge: number, refreshAge: number): string[] {
  const options = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const };
  return [
    serialize(ACCESS_COOKIE, access, { ...options, path: '/api/v1', maxAge: accessAge }),
    serialize(REFRESH_COOKIE, refresh, { ...options, path: '/api/v1/auth', maxAge: refreshAge }),
  ];
}

@Injectable()
export class SessionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JwtService) private readonly jwt: JwtService,
  ) {}

  async issue(userId: string): Promise<string[]> {
    const id = randomUUID();
    const refreshToken = randomBytes(32).toString('base64url');
    const accessToken = await this.jwt.signAsync({ sub: userId, sid: id });
    await this.prisma.authSession.create({ data: {
      id, userId, refreshTokenHash: refreshHash(refreshToken),
      expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
    } });
    return sessionCookies(accessToken, refreshToken, ACCESS_SECONDS, SESSION_SECONDS);
  }

  private requireRefreshHash(token: string | undefined): string {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw this.unauthorized();
    return refreshHash(token);
  }

  async refresh(token: string | undefined): Promise<string[]> {
    const hash = this.requireRefreshHash(token);
    const replacement = randomBytes(32).toString('base64url');
    return this.prisma.$transaction(async tx => {
      const replacementHash = refreshHash(replacement);
      const { count } = await tx.authSession.updateMany({
        where: { refreshTokenHash: hash, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { refreshTokenHash: replacementHash },
      });
      if (!count) throw this.unauthorized();
      const session = await tx.authSession.findUniqueOrThrow({
        where: { refreshTokenHash: replacementHash },
        select: { id: true, userId: true, expiresAt: true },
      });
      const access = await this.jwt.signAsync({ sub: session.userId, sid: session.id });
      const remaining = Math.ceil((session.expiresAt.getTime() - Date.now()) / 1000);
      if (remaining <= 0) throw this.unauthorized();
      return sessionCookies(access, replacement, Math.min(ACCESS_SECONDS, remaining), remaining);
    });
  }

  async logout(token: string | undefined): Promise<string[]> {
    const hash = this.requireRefreshHash(token);
    const result = await this.prisma.authSession.updateMany({
      where: { refreshTokenHash: hash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!result.count) throw this.unauthorized();
    return sessionCookies('', '', 0, 0);
  }

  async authenticate(token: string): Promise<RegisteredUser> {
    let claims: { sub: string; sid: string; exp: number };
    try {
      claims = await this.jwt.verifyAsync(token);
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (typeof claims.sub !== 'string' || typeof claims.sid !== 'string' ||
          !uuid.test(claims.sub) || !uuid.test(claims.sid) || typeof claims.exp !== 'number' || !Number.isFinite(claims.exp)) {
        throw new Error('Invalid access claims');
      }
    } catch {
      throw this.unauthorized();
    }
    const session = await this.prisma.authSession.findFirst({
      where: { id: claims.sid, userId: claims.sub, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { user: { select: { id: true, emailNormalized: true, createdAt: true } } },
    });
    if (!session) throw this.unauthorized();
    return { id: session.user.id, email: session.user.emailNormalized, createdAt: session.user.createdAt.toISOString() };
  }

  private unauthorized(): UnauthorizedException {
    return new UnauthorizedException({ error: { code: 'INVALID_SESSION', message: 'Authentication required' } });
  }
}
