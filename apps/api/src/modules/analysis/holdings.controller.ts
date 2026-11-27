import { Controller, Get, Header, Inject, Param, ParseUUIDPipe, Req, UseGuards } from '@nestjs/common';
import { AccessGuard, type AuthenticatedRequest } from '../auth/access.guard';
import { HoldingsService } from './holdings.service';
import { ValuationService } from './valuation.service';

@Controller('portfolios')
@UseGuards(AccessGuard)
export class HoldingsController {
  constructor(
    @Inject(HoldingsService) private readonly holdings: HoldingsService,
    @Inject(ValuationService) private readonly valuations: ValuationService,
  ) {}

  // 보유 자산 조회
  @Get(':id/holdings')
  @Header('Cache-Control', 'no-store')
  list(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.holdings.list(request.user.id, id);
  }

  // 평가 금액, 손익
  @Get(':id/valuation')
  @Header('Cache-Control', 'no-store')
  valuation(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.valuations.get(request.user.id, id);
  }

  // 자산 비중 분석
  @Get(':id/allocation')
  @Header('Cache-Control', 'no-store')
  allocation(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.valuations.allocation(request.user.id, id);
  }
}
