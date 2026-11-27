import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { QuoteProvider, type Quote, type QuoteListing } from './quote-provider';
import { latestExpectedUsWeekday } from './twelve-data-client';
import { storeLatestQuote } from './store-latest-quote';

@Injectable()
export class QuotesService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(QuoteProvider) private readonly provider: QuoteProvider,
  ) {}

  async latest(id: string) {
    const asset = await this.db.asset.findUnique({
      where: { id },
      select: { id: true, symbol: true, exchangeMic: true, currency: true },
    });
    if (!asset) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Asset not found' } });

    const { source, quotes, freshSince, providerUnavailable } = await this.forListings([asset]);
    const cached = quotes[0];
    if (!cached && providerUnavailable) {
      throw new ServiceUnavailableException({ error: { code: 'PROVIDER_UNAVAILABLE', message: 'Quote provider unavailable' } });
    }
    const base = { assetId: asset.id, currency: asset.currency, source };
    if (!cached) return { ...base, status: 'missing', price: null, priceAsOf: null, fetchedAt: null };
    return { ...base, status: cached.priceAsOf < freshSince ? 'stale' : 'fresh',
      price: cached.price, priceAsOf: cached.priceAsOf, fetchedAt: cached.fetchedAt };
  }

  async forListings(listings: readonly QuoteListing[]) {
    const source = this.provider.source;
    // Dates for daily closes are stored as UTC calendar dates.
    const now = new Date();
    const freshSince = source === 'twelvedata' ? latestExpectedUsWeekday(now) : now;
    freshSince.setUTCHours(0, 0, 0, 0);
    const read = async (ids: string[]): Promise<Quote[]> => {
      const rows = await this.db.marketQuote.findMany({ where: { assetId: { in: ids }, source } });
      return rows.map(row => ({ ...row, price: row.price.toFixed() }));
    };
    const assetIds = listings.map(listing => listing.id);
    const cached = assetIds.length ? await read(assetIds) : [];
    // A recent lookup may legitimately return a prior trading day.
    const retryAfter = Date.now() - 15 * 60_000;
    const freshIds = new Set(cached.filter(quote => quote.priceAsOf >= freshSince ||
      (source === 'twelvedata' && quote.fetchedAt.getTime() >= retryAfter)).map(quote => quote.assetId));
    const needsRefresh = listings.filter(listing => !freshIds.has(listing.id));
    if (!needsRefresh.length) return { source, freshSince, quotes: cached, providerUnavailable: false };

    let fetched: Quote[];
    try {
      fetched = await this.provider.fetchQuotes(needsRefresh);
    } catch {
      return { source, freshSince, quotes: cached, providerUnavailable: true };
    }
    const requested = new Set(needsRefresh.map(listing => listing.id));
    const updates = fetched.filter(quote => quote.source === source && requested.has(quote.assetId));
    if (!updates.length) return { source, freshSince, quotes: cached, providerUnavailable: false };
    await Promise.all(updates.map(quote => storeLatestQuote(this.db, quote)));
    // A concurrent refresh may have stored a newer price than the one returned to us.
    return { source, freshSince, quotes: await read(assetIds), providerUnavailable: false };
  }
}
