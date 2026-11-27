import type { Prisma, Transaction } from '../../generated/prisma/client';

import { AnalysisDecimal } from './analysis-decimal';

// holding 계산에 필요한 field
type HoldingTrade = Pick<Transaction, 'id' | 'assetId' | 'side' | 'quantity' | 'unitPrice' | 'fee'>;
// 수량 및 총 매입원가
type Balance = { quantity: Prisma.Decimal; remainingCost: Prisma.Decimal };

export function calculateHoldings(trades: readonly HoldingTrade[]) {
  // 종목별 balance
  const balances = new Map<string, Balance>();

  for (const trade of trades) {
    const quantity = new AnalysisDecimal(trade.quantity);
    const balance = balances.get(trade.assetId);
    
    // 처음 매수하는 경우 둘 다 0
    const previousQuantity = balance?.quantity ?? new AnalysisDecimal(0);
    const previousCost = balance?.remainingCost ?? new AnalysisDecimal(0);

    if (trade.side === 'BUY') {
      // quantity 더해주고, cost+=(fee + quantity * unit 가격)
      balances.set(trade.assetId, {
        quantity: previousQuantity.plus(quantity),
        remainingCost: previousCost.plus(quantity.times(trade.unitPrice)).plus(trade.fee),
      });
      continue;
    }

    const remainingQuantity = previousQuantity.minus(quantity);
    // 음수인 경우 error
    if (remainingQuantity.isNegative()) throw new Error('Ledger oversell at trade ' + trade.id);
    // 0인 경우 Map에서 제거
    if (remainingQuantity.isZero()) {
      balances.delete(trade.assetId);
      continue;
    }

    // 부분 매도 시 -> cost는 quantity 변화에 비례해서 감소 
    balances.set(trade.assetId, {
      quantity: remainingQuantity,
      remainingCost: previousCost.times(remainingQuantity).dividedBy(previousQuantity),
    });
  }

  // 평균 cost까지 추가해서 객체 배열 반환
  return Array.from(balances, ([assetId, { quantity, remainingCost }]) => ({
    assetId,
    quantity,
    remainingCost,
    averagePurchasePrice: remainingCost.dividedBy(quantity),
  }));
}
