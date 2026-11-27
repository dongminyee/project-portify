import { Controller, Get, Header, Req, UseGuards } from '@nestjs/common';
import { AccessGuard } from '../auth/access.guard';
import type { AuthenticatedRequest } from '../auth/access.guard';

@Controller('users')
export class UsersController {
  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(AccessGuard)
  me(@Req() request: AuthenticatedRequest) {
    return { user: request.user };
  }
}
