import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { parse } from 'cookie';
import { SessionService } from './session.service';
import { ACCESS_COOKIE } from './auth.config';
import type { RegisteredUser } from './auth.service';


export type AuthenticatedRequest = { headers: { cookie?: string }; user: RegisteredUser };

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(@Inject(SessionService) private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    // cookie parsing 후 access token 가져오기
    const token = parse(request.headers.cookie ?? '')[ACCESS_COOKIE];
    if (!token) throw new UnauthorizedException({ error: { code: 'INVALID_SESSION', message: 'Authentication required' } });

    // token 인증 후 사용자 정보 저장
    request.user = await this.sessions.authenticate(token)
    return true;
  }
}
