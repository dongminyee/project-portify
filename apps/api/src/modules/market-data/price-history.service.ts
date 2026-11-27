import { BadRequestException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { QuoteProvider, type DailyClose } from './quote-provider';
import { validateMarketPrice } from './validate-market-price';

const dayMs = 86_400_000;
const maxDays = 366;

function parseDay(value: unknown): Date {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000-')) {
    const date = new Date(value + 'T00:00:00.000Z');
    if (Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value) return date;
  }
  throw new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'from and to must be valid YYYY-MM-DD dates' } });
}

@Injectable()
export class PriceHistoryService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(QuoteProvider) private readonly provider: QuoteProvider,
  ) {}

  async history(id: string, from: unknown, to: unknown) {
    const start = parseDay(from);
    const end = parseDay(to);
    if (start > end || end.getTime() > Date.now() || end.getTime() - start.getTime() >= maxDays * dayMs) {
      throw new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Choose an ordered range of up to 366 days ending today or earlier (UTC)' } });
    }
    const listing = await this.db.asset.findUnique({
      where: { id }, select: { id: true, symbol: true, exchangeMic: true, currency: true },
    });
    if (!listing) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Asset not found' } });

    const source = this.provider.source;
    const readHistory = () => this.db.dailyPrice.findMany({
      where: { assetId: listing.id, source, tradingDate: { gte: start, lte: end } },
      orderBy: { tradingDate: 'asc' },
    });
    let rows = await readHistory();
    const cached = new Set(rows.map(row => row.tradingDate.getTime()));
    const gaps: Date[] = [];
    for (let day = start.getTime(); day <= end.getTime(); day += dayMs) {
      if (!cached.has(day)) gaps.push(new Date(day));
    }

    if (gaps.length > 0) {
      let closes: DailyClose[];
      try {
        const requested = new Set(gaps.map(day => day.getTime()));
        closes = (await this.provider.fetchDailyCloses(listing, gaps))
          .filter(close => requested.has(close.tradingDate.getTime()));
        for (const close of closes) validateMarketPrice(close.close);
      } catch {
        throw new ServiceUnavailableException({ error: { code: 'PROVIDER_UNAVAILABLE', message: 'Price history provider unavailable' } });
      }
      if (closes.length > 0) {
        await this.db.dailyPrice.createMany({
          data: closes.map(close => ({ ...close, assetId: listing.id, source })),
          skipDuplicates: true,
        });
        rows = await readHistory();
      }
    }

    return {
      assetId: listing.id, source, currency: listing.currency,
      from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10),
      items: rows.map(row => ({
        tradingDate: row.tradingDate.toISOString().slice(0, 10),
        close: row.close.toFixed(), adjustmentBasis: row.adjustmentBasis,
      })),
    };
  }
}
