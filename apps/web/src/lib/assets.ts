import { z } from 'zod';
import { listing, pageOf, read, timestamp } from './response';
import { privateRequest, SessionExpired } from './session';

const asset = listing.extend({ currency: z.literal('USD') });
const price = z.string().regex(/^(0|[1-9]\d*)(\.\d{1,8})?$/).regex(/[1-9]/);
const dailyClose = z.object({
  tradingDate: timestamp.regex(/^\d{4}-\d{2}-\d{2}$/), close: price, adjustmentBasis: z.enum(['RAW', 'ADJUSTED']),
});

function metadata(assetId: string) {
  return z.object({ assetId: z.literal(assetId), source: z.string(), currency: z.literal('USD') });
}

export async function searchAssets(query: string, cursor: string | null) {
  const params = new URLSearchParams({ query });
  if (cursor) params.set('cursor', cursor);
  const response = await privateRequest('/assets?' + params);
  if (response.status === 401) throw new SessionExpired('Sign in to search assets.');
  if (response.status === 400) throw new Error('Enter a search of up to 100 characters.');
  if (!response.ok) throw new Error('Could not load the catalog.');
  return read(pageOf(asset), await response.json(), 'catalog');
}

export async function getAssetQuote(assetId: string) {
  const response = await privateRequest('/assets/' + encodeURIComponent(assetId) + '/quote');
  if (response.status === 401) throw new SessionExpired('Sign in to view this quote.');
  if (response.status === 404) throw new Error('This listing is unavailable.');
  if (response.status === 503) throw new Error('The quote provider is unavailable.');
  if (!response.ok) throw new Error('Could not load the quote.');

  const quote = z.discriminatedUnion('status', [
    z.object({ status: z.enum(['fresh', 'stale']), price, priceAsOf: timestamp, fetchedAt: timestamp }),
    z.object({ status: z.literal('missing'), price: z.null(), priceAsOf: z.null(), fetchedAt: z.null() }),
  ]).and(metadata(assetId));
  return read(quote, await response.json(), 'quote');
}

export async function getPriceHistory(assetId: string, from: string, to: string) {
  const params = new URLSearchParams({ from, to });
  const response = await privateRequest('/assets/' + encodeURIComponent(assetId) + '/history?' + params);
  if (response.status === 401) throw new SessionExpired('Sign in to view historical prices.');
  if (response.status === 404) throw new Error('This listing is unavailable.');
  if (!response.ok) throw new Error('Could not load closing prices.');

  return read(metadata(assetId).extend({ items: z.array(dailyClose) }), await response.json(), 'price history');
}
