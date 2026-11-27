import { BadRequestException, CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';

@Injectable()
export class AuthRequestGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    // header 객체
    const { headers } = context.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> }>();
    
    // Origin 확인
    if (headers.origin !== (process.env.WEB_ORIGIN ?? 'http://localhost:3000') || headers['x-portify-client'] !== 'web') {
      throw new ForbiddenException({ error: { code: 'INVALID_ORIGIN', message: 'Request origin or client header is not allowed' } });
    }

    // Content type을 json으로 한정
    const contentType = headers['content-type'];
    if (typeof contentType !== 'string' || contentType.split(';')[0].trim().toLowerCase() !== 'application/json') {
      throw new BadRequestException({ error: { code: 'INVALID_CONTENT_TYPE', message: 'Use application/json' } });
    }
    return true;
  }
}
