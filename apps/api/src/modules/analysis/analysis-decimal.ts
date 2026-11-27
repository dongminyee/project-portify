import { Prisma } from '../../generated/prisma/client';

// precision 60, 반올림하는 Decimal 객체 정의
export const AnalysisDecimal = Prisma.Decimal.clone({ precision: 60, rounding: Prisma.Decimal.ROUND_HALF_EVEN });
