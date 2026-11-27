import type { JwtModuleOptions } from '@nestjs/jwt';

export const ACCESS_SECONDS = 15 * 60;
export const SESSION_SECONDS = 7 * 24 * 60 * 60;
export const ACCESS_COOKIE = 'portify_access';
export const REFRESH_COOKIE = 'portify_refresh';

export function jwtOptions(): JwtModuleOptions {
  const secret = process.env.JWT_SECRET;
  if (!secret || !/^[0-9a-fA-F]{64}$/.test(secret)) {
    throw new Error('JWT_SECRET must contain exactly 64 hexadecimal characters from a secure random generator');
  }
  return {
    secret: Buffer.from(secret, 'hex'),
    signOptions: { algorithm: 'HS256', expiresIn: ACCESS_SECONDS, issuer: 'portify-api', audience: 'portify-web' },
    verifyOptions: { algorithms: ['HS256'], issuer: 'portify-api', audience: 'portify-web' },
  };
}
