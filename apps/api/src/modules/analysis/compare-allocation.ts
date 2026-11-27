import { AnalysisDecimal } from './analysis-decimal';
import type { calculateAllocation } from './calculate-allocation';

type Allocation = ReturnType<typeof calculateAllocation>;
type Target = { assetId: string; weightBps: number };

export function compareAllocation(allocation: Allocation, targets: readonly Target[]) {
  // target 없을 때 null 반환
  if (targets.length === 0) return null;

  // 보유 asset map, target asset map
  const actuals = new Map(allocation.items.map(item => [item.assetId, item.weightPercent]));
  const targetWeights = new Map(targets.map(item => [item.assetId, item.weightBps]));
  // 두 asset 합집합
  const assetIds = new Set([...actuals.keys(), ...targetWeights.keys()]);
  // 보유하지 않는 경우 -> 전체 평가금이 0보다 크면 0, or null
  const unheldWeight = allocation.items.some(item => item.weightPercent !== null) ? new AnalysisDecimal(0) : null;

  // target과의 차이 반환
  return Array.from(assetIds, assetId => {
    const actualPercent = actuals.get(assetId) ?? unheldWeight;
    const targetPercent = new AnalysisDecimal(targetWeights.get(assetId) ?? 0).dividedBy(100);
    return {
      assetId, actualPercent, targetPercent,
      deviationPoints: actualPercent?.minus(targetPercent) ?? null,
    };
  });
}
