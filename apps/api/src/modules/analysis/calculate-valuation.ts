import type { Quote } from '../market-data/quote-provider';
import { AnalysisDecimal } from './analysis-decimal';
import type { calculateHoldings } from './calculate-holdings';

// holdnigResult에서 pick
type Holding = Pick<ReturnType<typeof calculateHoldings>[number], 'assetId' | 'quantity' | 'remainingCost'>;

export function calculateValuation(holdings: readonly Holding[], quotes: readonly Quote[], source: string, freshSince: Date) {
  // 해당 source에 해당하는 quote을 assetId에 대한 map 형태로 반환
  const byAsset = new Map(quotes.filter(quote => quote.source === source).map(quote => [quote.assetId, quote]));

  // 전체 원가
  let remainingCost = new AnalysisDecimal(0);
  // quote 정보가 있는 asset들에 대한 총 평가금액
  let pricedSubtotal = new AnalysisDecimal(0);
  let oldestPriceAsOf: Date | null = null;
  let newestPriceAsOf: Date | null = null;
  // quote 정보 없는 asset 수
  let missingCount = 0;
  // 오래된 quote을 가지고 있는 asset 수
  let staleCount = 0;

  
  const items = holdings.map(holding => {
    // 전체 원가 누적
    remainingCost = remainingCost.plus(holding.remainingCost);

    const quote = byAsset.get(holding.assetId);
    // quote 없는 경우
    if (!quote) {
      missingCount++;
      return {
        ...holding, status: 'missing' as const, price: null, priceAsOf: null, fetchedAt: null,
        value: null, unrealizedGain: null, unrealizedGainPercent: null,
      };
    }

    // 수량 * 시세
    const value = new AnalysisDecimal(holding.quantity).times(quote.price);
    // 차익
    const unrealizedGain = value.minus(holding.remainingCost);
    // 기준보다 quote이 오래된 경우 stale
    const stale = quote.priceAsOf < freshSince;
    if (stale) staleCount++;
    pricedSubtotal = pricedSubtotal.plus(value);
    // 가장 오래된/최근 quote으로 update
    if (!oldestPriceAsOf || quote.priceAsOf < oldestPriceAsOf) oldestPriceAsOf = quote.priceAsOf;
    if (!newestPriceAsOf || quote.priceAsOf > newestPriceAsOf) newestPriceAsOf = quote.priceAsOf;
    return {
      ...holding,
      status: stale ? 'stale' as const : 'fresh' as const,
      price: new AnalysisDecimal(quote.price),
      priceAsOf: quote.priceAsOf,
      fetchedAt: quote.fetchedAt,
      value,
      unrealizedGain,
      unrealizedGainPercent: unrealizedGain.times(100).dividedBy(holding.remainingCost),  // 원금에 대한 차익 비율
    };
  });

  const complete = missingCount === 0;
  // 총 수익
  const unrealizedGain = complete ? pricedSubtotal.minus(remainingCost) : null;
  
  
  return {
    source, complete, missingCount, staleCount, oldestPriceAsOf, newestPriceAsOf,
    remainingCost, pricedSubtotal, securitiesValue: complete ? pricedSubtotal : null,
    unrealizedGain,
    unrealizedGainPercent: unrealizedGain !== null && !remainingCost.isZero()
      ? unrealizedGain.times(100).dividedBy(remainingCost)
      : null,
    items,
  };
}
