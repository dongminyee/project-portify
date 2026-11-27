import type { Prisma } from '../../generated/prisma/client';
import { AnalysisDecimal } from './analysis-decimal';
import type { calculateValuation } from './calculate-valuation';

type Valuation = ReturnType<typeof calculateValuation>;

// 3 field -> complete 여부, securitiesValue, {assetId와 value 객체} 배열
type AllocationInput = Pick<Valuation, 'complete' | 'securitiesValue'> & {
  items: readonly Pick<Valuation['items'][number], 'assetId' | 'value'>[];
};

export function calculateAllocation(valuation: AllocationInput) {
  const { complete, securitiesValue } = valuation;

  // 전체 평가 금액
  const total = complete && securitiesValue?.greaterThan(0) ? securitiesValue : null;

  // 평가금의 비율 반환 함수
  const weight = (value: Prisma.Decimal | null) =>
    total && value !== null ? new AnalysisDecimal(value).times(100).dividedBy(total) : null;
  // asset별 비중
  const items = valuation.items.map(({ assetId, value }) => ({ assetId, value, weightPercent: weight(value) }));
  if (total === null || items.length === 0) {
    return { complete, items, largestWeightPercent: null, topThreeWeightPercent: null };
  }

  // value가 있는 asset들에 대해 상위 3개
  const topValues = items.flatMap(item => item.value === null ? [] : [item.value])
    .sort((left, right) => right.comparedTo(left))
    .slice(0, 3);
  // 상위 3개 누적합
  const topThreeValue = topValues.reduce((sum, value) => sum.plus(value), new AnalysisDecimal(0));

  return {
    complete,
    items,
    largestWeightPercent: weight(topValues[0] ?? null),
    topThreeWeightPercent: weight(topThreeValue),
  };
}
