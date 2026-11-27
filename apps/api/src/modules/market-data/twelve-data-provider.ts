import { QuoteProvider, type Quote, type QuoteListing } from './quote-provider';
import { fetchLatestUsClose, fetchUsDailyCloses } from './twelve-data-client';

function supported(listing: QuoteListing) {
  return (listing.symbol === 'AAPL' && listing.exchangeMic === 'XNAS')
    || (listing.symbol === 'VOO' && listing.exchangeMic === 'ARCX');
}

export class TwelveDataProvider extends QuoteProvider {
  readonly source = 'twelvedata';

  async fetchQuotes(listings: readonly QuoteListing[]): Promise<Quote[]> {
    const quotes = await Promise.all(listings.filter(supported).map(async listing => {
      const bar = await fetchLatestUsClose(listing);
      return bar && {
        assetId: listing.id, source: this.source, price: bar.close,
        priceAsOf: new Date(bar.tradingDate), fetchedAt: new Date(),
      };
    }));
    return quotes.filter((quote): quote is Quote => quote !== null);
  }

  async fetchDailyCloses(listing: QuoteListing, dates: readonly Date[]) {
    if (!supported(listing)) return [];
    return fetchUsDailyCloses(listing, dates.filter(date => date.getUTCDay() !== 0 && date.getUTCDay() !== 6));
  }
}
