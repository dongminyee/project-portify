import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';

// tx: 해당 Transaction의 Prisma Client
export async function lockPortfolio(tx: Prisma.TransactionClient, userId: string, portfolioId: string) {

  // version 객체 배열
  // (Tagged Template Literal 문법) -> 삽입된 값은 따로 분리해서 전달
  // SELECT FOR UPDATE -> transaction 종료 시까지 record에 lock(동시에 update 등 방지)
  const [portfolio] = await tx.$queryRaw<{ version: number }[]>`
    SELECT version FROM portfolios WHERE id = ${portfolioId} AND user_id = ${userId} FOR UPDATE
  `;
  if (!portfolio) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
  return portfolio;
}
