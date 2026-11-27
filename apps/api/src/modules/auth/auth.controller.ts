import { parse } from 'cookie';
import { REFRESH_COOKIE } from './auth.config';
import { SessionService } from './session.service';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AuthRequestGuard } from './auth-request.guard';
import { LoginDto } from './login.dto';
import { BadRequestException, Body, Controller, Header, Headers, Inject, Post, UseGuards, ValidationPipe, HttpCode, Res } from '@nestjs/common';
import { AuthService, RegisteredUser } from './auth.service';
import { RegisterDto } from './register.dto';

type CookieResponse = { append(name: string, value: string): unknown };

function appendCookies(response: CookieResponse, cookies: string[]): void {
  for (const cookie of cookies) response.append('Set-Cookie', cookie);
}

@Controller('auth')
@UseGuards(ThrottlerGuard, AuthRequestGuard)
export class AuthController {
  constructor(
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  @Post('register')
  @Header('Cache-Control', 'no-store')
  register(
    @Body(new ValidationPipe({
      expectedType: RegisterDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
      validationError: { target: false, value: false },
      exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Provide a valid email and a password of 12–128 characters; extra fields are not allowed' } }),
    })) input: RegisterDto,
  ): Promise<{ user: RegisteredUser }> {
    return this.auth.register(input);
  }

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async login(@Body(new ValidationPipe({
    expectedType: LoginDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
    validationError: { target: false, value: false },
    exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Provide a valid email and a password of 1–128 characters; extra fields are not allowed' } }),
  })) input: LoginDto,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<{ user: RegisteredUser }> {
    const result = await this.auth.login(input);
    const cookies = await this.sessions.issue(result.user.id);
    appendCookies(response, cookies);
    return result;
  }

  @Post('refresh')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async refresh(
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    appendCookies(response, await this.sessions.refresh(parse(cookie ?? '')[REFRESH_COOKIE]));
  }

  @Post('logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async logout(
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    appendCookies(response, await this.sessions.logout(parse(cookie ?? '')[REFRESH_COOKIE]));
  }
}
