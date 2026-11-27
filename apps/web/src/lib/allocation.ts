import { z } from 'zod';
import { assetKey, decimal, read } from './response';
import { portfolioReport, quoteIssue, report } from './reports';

const comparison = z.object({
  asset: assetKey, actualPercent: decimal.nullable(), targetPercent: decimal, deviationPoints: decimal.nullable(),
}).refine(row => (row.actualPercent === null) === (row.deviationPoints === null));
export type AllocationComparison = z.infer<typeof comparison>;

const allocation = report.extend({
  largestWeightPercent: decimal.nullable(), topThreeWeightPercent: decimal.nullable(),
  comparison: z.array(comparison).nullable(),
  items: z.array(quoteIssue.extend({ value: decimal.nullable(), weightPercent: decimal.nullable() })),
});

export async function getAllocation(portfolioId: string) {
  const body = read(allocation, await portfolioReport(portfolioId, 'allocation'), 'allocation');
  if (body.portfolioId !== portfolioId.toLowerCase()) throw new Error('Unexpected allocation response.');
  return body;
}
