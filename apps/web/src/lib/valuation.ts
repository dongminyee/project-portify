import { z } from 'zod';
import { decimal, read, timestamp } from './response';
import { portfolioReport, quoteIssue, report } from './reports';

const valuation = report.extend({
  unrealizedGain: decimal.nullable(), unrealizedGainPercent: decimal.nullable(),
  oldestPriceAsOf: timestamp.nullable(), newestPriceAsOf: timestamp.nullable(), items: z.array(quoteIssue),
}).refine(row => row.complete === (row.securitiesValue !== null) && row.complete === (row.unrealizedGain !== null));

export async function getValuation(portfolioId: string) {
  const body = read(valuation, await portfolioReport(portfolioId, 'valuation'), 'valuation');
  if (body.portfolioId !== portfolioId.toLowerCase()) throw new Error('Unexpected valuation response.');
  return body;
}
