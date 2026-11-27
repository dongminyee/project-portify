import { Controller, Get, Header, Inject, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { AccessGuard } from '../auth/access.guard';
import { PriceHistoryService } from './price-history.service';
import { QuotesService } from './quotes.service';

@Controller('assets')
@UseGuards(AccessGuard)
export class QuotesController {
  constructor(
    @Inject(QuotesService) private readonly quotes: QuotesService,
    @Inject(PriceHistoryService) private readonly prices: PriceHistoryService,
  ) {}

  @Get(':id/quote')
  @Header('Cache-Control', 'no-store')
  latest(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.quotes.latest(id);
  }

  @Get(':id/history')
  @Header('Cache-Control', 'no-store')
  history(@Param('id', new ParseUUIDPipe()) id: string, @Query('from') from: unknown, @Query('to') to: unknown) {
    return this.prices.history(id, from, to);
  }
}
