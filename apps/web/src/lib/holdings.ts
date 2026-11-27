import { z } from 'zod';
import { listing, read, unsignedDecimal } from './response';
import { portfolioReport } from './reports';

const holding = z.object({
  asset: listing, quantity: unsignedDecimal, remainingCost: unsignedDecimal, averagePurchasePrice: unsignedDecimal,
});

export async function getHoldings(portfolioId: string) {
  const body = await portfolioReport(portfolioId, 'holdings');
  return read(z.object({ portfolioId: z.literal(portfolioId.toLowerCase()), currency: z.literal('USD'), items: z.array(holding) }), body, 'holdings');
}
