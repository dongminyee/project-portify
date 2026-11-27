import { Inject, Injectable } from '@nestjs/common';
import { QuotesService } from '../market-data/quotes.service';
import { compareAllocation } from './compare-allocation';
import { calculateAllocation } from './calculate-allocation';
import { calculateValuation } from './calculate-valuation';
import { HoldingsService } from './holdings.service';

@Injectable()
export class ValuationService {
  constructor(
    @Inject(HoldingsService) private readonly holdings: HoldingsService,
    @Inject(QuotesService) private readonly marketData: QuotesService,
  ) {}


  async get(userId: string, portfolioId: string) {
    const { portfolio, assets, valuation, providerUnavailable } = await this.snapshot(userId, portfolioId);

    // 평가 금액, 수익 등의 결과 반환
    return {
      ...portfolio,
      ...valuation,
      providerUnavailable,
      remainingCost: valuation.remainingCost.toFixed(),
      pricedSubtotal: valuation.pricedSubtotal.toFixed(),
      securitiesValue: valuation.securitiesValue?.toFixed() ?? null,
      unrealizedGain: valuation.unrealizedGain?.toFixed() ?? null,
      unrealizedGainPercent: valuation.unrealizedGainPercent?.toFixed() ?? null,
      items: valuation.items.map((position, index) => ({
        ...position,
        asset: assets[index],
        quantity: position.quantity.toFixed(),
        remainingCost: position.remainingCost.toFixed(),
        price: position.price?.toFixed() ?? null,
        value: position.value?.toFixed() ?? null,
        unrealizedGain: position.unrealizedGain?.toFixed() ?? null,
        unrealizedGainPercent: position.unrealizedGainPercent?.toFixed() ?? null,
      })),
    };
  }


  async allocation(userId: string, portfolioId: string) {
    const { portfolio, assets, allAssets, targets, valuation, providerUnavailable } = await this.snapshot(userId, portfolioId, true);
    // 현재 종목별 비중, 상위 종목 비중 계산
    const allocation = calculateAllocation(valuation);
    // 현재 비중과 목표 비중의 차이 계산
    const comparison = compareAllocation(allocation, targets);
    // assetId 기반 Map
    const byId = new Map(comparison?.map(row => [row.assetId, row]));
    
    return {
      ...portfolio,
      source: valuation.source,
      providerUnavailable,
      complete: allocation.complete,
      comparison: comparison === null ? null : allAssets.map(asset => {
        const row = byId.get(asset.id)!;
        return {
          asset, actualPercent: row.actualPercent?.toFixed() ?? null,
          targetPercent: row.targetPercent.toFixed(), deviationPoints: row.deviationPoints?.toFixed() ?? null,
        };
      }),
      securitiesValue: valuation.securitiesValue?.toFixed() ?? null,
      pricedSubtotal: valuation.pricedSubtotal.toFixed(),
      largestWeightPercent: allocation.largestWeightPercent?.toFixed() ?? null,
      topThreeWeightPercent: allocation.topThreeWeightPercent?.toFixed() ?? null,
      items: allocation.items.map((position, index) => ({
        asset: assets[index],
        value: position.value?.toFixed() ?? null,
        weightPercent: position.weightPercent?.toFixed() ?? null,
        status: valuation.items[index].status,
        priceAsOf: valuation.items[index].priceAsOf,
      })),
    };
  }

  private async snapshot(userId: string, portfolioId: string, includeTargets = false) {

    const { items: holdings, portfolio, assets: allAssets, targets } = await this.holdings.snapshot(userId, portfolioId, includeTargets);
    // 시세 조회
    const { source, quotes, freshSince, providerUnavailable } = await this.marketData.forListings(holdings.map(holding => holding.asset));

    // 평가 금액, 수익 분석
    const positions = holdings.map(({ assetId, quantity, remainingCost }) => ({ assetId, quantity, remainingCost }));
    const valuation = calculateValuation(positions, quotes, source, freshSince);

    return { portfolio, allAssets, targets, assets: holdings.map(holding => holding.asset), valuation, providerUnavailable };
  }
}
