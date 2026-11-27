import type { Prisma } from '../../generated/prisma/client';
import type { Quote } from './quote-provider';
import { validateMarketPrice } from './validate-market-price';

export async function storeLatestQuote(db: Pick<Prisma.TransactionClient, '$executeRaw'>, quote: Quote): Promise<void> {
  validateMarketPrice(quote.price);
  // MySQL evaluates assignments left to right. Compare timestamps before replacing them.
  await db.$executeRaw`
    INSERT INTO market_quotes (asset_id, source, price, price_as_of, fetched_at)
    VALUES (${quote.assetId}, ${quote.source}, ${quote.price}, ${quote.priceAsOf}, ${quote.fetchedAt}) AS incoming
    ON DUPLICATE KEY UPDATE
      price = IF((incoming.price_as_of, incoming.fetched_at) > (market_quotes.price_as_of, market_quotes.fetched_at),
                 incoming.price, market_quotes.price),
      fetched_at = IF((incoming.price_as_of, incoming.fetched_at) > (market_quotes.price_as_of, market_quotes.fetched_at),
                      incoming.fetched_at, market_quotes.fetched_at),
      price_as_of = GREATEST(incoming.price_as_of, market_quotes.price_as_of)
  `;
}
