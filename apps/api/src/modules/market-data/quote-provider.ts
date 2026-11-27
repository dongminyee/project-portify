import type { Asset, PriceAdjustmentBasis } from '../../generated/prisma/client';

export type QuoteListing = Pick<Asset, 'id' | 'exchangeMic' | 'symbol'>;

export type Quote = {
  assetId: string;
  source: string;
  price: string;
  priceAsOf: Date;
  fetchedAt: Date;
};

export type DailyClose = {
  tradingDate: Date;
  close: string;
  adjustmentBasis: PriceAdjustmentBasis;
  fetchedAt: Date;
};

export abstract class QuoteProvider {
  abstract readonly source: string;
  // Dates are UTC midnights. Omit dates with no closing price.
  abstract fetchDailyCloses(listing: QuoteListing, dates: readonly Date[]): Promise<DailyClose[]>;

  // Return one quote per available asset ID. Omit listings the provider cannot price.
  abstract fetchQuotes(listings: readonly QuoteListing[]): Promise<Quote[]>;
}
