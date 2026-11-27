import { BadRequestException, Body, Controller, Get, Header, Inject, Param, ParseUUIDPipe, Put, Req, UseGuards, ValidationPipe } from '@nestjs/common';
import { AccessGuard, type AuthenticatedRequest } from '../auth/access.guard';
import { AuthRequestGuard } from '../auth/auth-request.guard';
import { ReplaceTargetsDto } from './target-allocations.dto';
import { TargetAllocationsService } from './target-allocations.service';

@Controller('portfolios/:id/targets')
@UseGuards(AccessGuard)
export class TargetAllocationsController {
  constructor(@Inject(TargetAllocationsService) private readonly targets: TargetAllocationsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.targets.list(req.user.id, id);
  }

  @Put()
  @UseGuards(AuthRequestGuard)
  @Header('Cache-Control', 'no-store')
  replace(@Req() req: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ValidationPipe({
      expectedType: ReplaceTargetsDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
      exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Invalid target allocation input' } }),
    })) input: ReplaceTargetsDto) {
    return this.targets.replace(req.user.id, id, input);
  }
}
