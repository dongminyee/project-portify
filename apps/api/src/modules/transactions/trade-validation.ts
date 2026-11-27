import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';

type AmountField = 'quantity' | 'unitPrice' | 'fee';
// quantity: 정수부 12자리 이하, 소수부 8자리 이하
const quantityFormat = /^(0|[1-9][0-9]{0,11})(\.[0-9]{1,8})?$/;
// money: 정수부 20자리 이하, 소수부 8자리 이하
const moneyFormat = /^(0|[1-9][0-9]{0,19})(\.[0-9]{1,8})?$/;

// quantity나 money가 올바른 입력인지 check
function parseAmount(field: AmountField, value: unknown): Prisma.Decimal {
  const format = field === 'quantity' ? quantityFormat : moneyFormat;

  // fee만 0 가능, 나머지는 0보다 커야 함
  if (typeof value !== 'string' || !format.test(value) || (field !== 'fee' && !/[1-9]/.test(value))) {
    throw new BadRequestException({ error: { code: 'INVALID_INPUT', field, message: 'Invalid trade ' + field } });
  }
  return new Prisma.Decimal(value);
}

// 올바른 입력인지 각각 체크 후 반환. fee는 undefined 가능
export function parseTradeAmounts(input: { quantity: unknown; unitPrice: unknown; fee?: unknown }) {
  return {
    quantity: parseAmount('quantity', input.quantity),
    unitPrice: parseAmount('unitPrice', input.unitPrice),
    fee: parseAmount('fee', input.fee === undefined ? '0' : input.fee),
  };
}

// 해당 포트폴리오에 대한 해당 asset의 trade를 시간순으로 따라가며 quantity가 음수가 되는 에러 check
export async function validateAssetHistory(tx: Prisma.TransactionClient, portfolioId: string, assetId: string): Promise<void> {
  const trades = await tx.transaction.findMany({
    where: { portfolioId, assetId },
    orderBy: [{ executedAt: 'asc' }, { ledgerOrder: 'asc' }],
    select: { id: true, side: true, quantity: true },
  });
  // 
  let units = 0n;
  for (const trade of trades) {

    // 소수 8째자리까지 고정 후 (*10^8)
    const quantity = BigInt(trade.quantity.toFixed(8).replace('.', ''));
    units += trade.side === 'BUY' ? quantity : -quantity;
    if (units < 0n) {
      throw new ConflictException({ error: {
        code: 'OVERSELL', transactionId: trade.id, message: 'Sale exceeds the shares held at its execution time',
      } });
    }
  }
}
