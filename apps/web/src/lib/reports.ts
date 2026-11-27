import { z } from 'zod';
import { assetKey, decimal, timestamp } from './response';
import { privateRequest, SessionExpired } from './session';

export const quoteIssue = z.object({
  asset: assetKey, status: z.enum(['fresh', 'stale', 'missing']), priceAsOf: timestamp.nullable(),
});
export const report = z.object({
  portfolioId: z.string(), currency: z.literal('USD'), source: z.string(),
  complete: z.boolean(), providerUnavailable: z.boolean(),
  pricedSubtotal: decimal, securitiesValue: decimal.nullable(),
});

export async function portfolioReport(id: string, name: 'holdings' | 'valuation' | 'allocation'): Promise<unknown> {
  const response = await privateRequest('/portfolios/' + encodeURIComponent(id) + '/' + name);
  if (response.status === 401) throw new SessionExpired('Sign in to view ' + name + '.');
  if (response.status === 404 || response.status === 400) throw new Error('Portfolio unavailable.');
  if (!response.ok) throw new Error('Could not load ' + name + '.');
  return response.json();
}
