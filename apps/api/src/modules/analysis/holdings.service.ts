import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { calculateHoldings } from './calculate-holdings';

@Injectable()
export class HoldingsService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  async list(userId: string, portfolioId: string) {
    const { items, portfolio } = await this.snapshot(userId, portfolioId);

    // portfolio의 asset 별 quantity, cost, 평균 매입가
    return {
      ...portfolio,
      items: items.map(({ asset, quantity, remainingCost, averagePurchasePrice }) => ({
        asset,
        quantity: quantity.toFixed(),
        remainingCost: remainingCost.toFixed(),
        averagePurchasePrice: averagePurchasePrice.toFixed(),
      })),
    };
  }

  snapshot(userId: string, portfolioId: string, includeTargets = false) {

    return this.db.$transaction(async tx => {

      // portfolio 존재 & 사용자 소유 여부 확인
      const portfolio = await tx.portfolio.findUnique({
        where: { id: portfolioId, userId },
        select: { id: true, currency: true, version: true },
      });
      if (!portfolio) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });

      // portfolio의 모든 trade 찾아서 asset별 quantity, cost 배열 계산
      const trades = await tx.transaction.findMany({
        where: { portfolioId: portfolio.id },
        orderBy: [{ executedAt: 'asc' }, { ledgerOrder: 'asc' }],
        select: { id: true, assetId: true, side: true, quantity: true, unitPrice: true, fee: true },
      });
      const positions = calculateHoldings(trades);

      // target allocation 조회 필요시 portfolio의 목표 비중 조회
      const targets = includeTargets ? await tx.targetAllocation.findMany({
        where: { portfolioId: portfolio.id }, select: { assetId: true, weightBps: true },
      }) : [];

      // target, 현재 보유 asset 합집합
      const assetIds = [...new Set([...positions, ...targets].map(row => row.assetId))];
      // 합집합에 포함되는 asset 한 번에 조회
      const assets = assetIds.length === 0 ? [] : await tx.asset.findMany({
        where: { id: { in: assetIds } },
        select: { id: true, symbol: true, exchangeMic: true, name: true, type: true },
        orderBy: [{ symbol: 'asc' }, { exchangeMic: 'asc' }],
      });

      
      const byAssetId = new Map(positions.map(position => [position.assetId, position]));
      return {
        portfolio: { portfolioId: portfolio.id, currency: portfolio.currency, portfolioVersion: portfolio.version },
        targets, assets,
        
        // quantity,cost 정보 & asset 정보 결합하여 객체 배열 반환
        items: assets.flatMap(asset => {
          const position = byAssetId.get(asset.id);
          return position ? [{ ...position, asset }] : [];
        }),
      };
    }, { isolationLevel: 'RepeatableRead' });
  }
}
