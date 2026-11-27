import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma/client';
import { lockPortfolio } from '../portfolios/lock-portfolio';
import { ReplaceTargetsDto } from './target-allocations.dto';

async function readTargets(tx: Prisma.TransactionClient, userId: string, id: string) {
  const portfolio = await tx.portfolio.findUnique({
    where: { id, userId },
    select: {
      id: true, version: true,
      targetAllocations: {
        orderBy: [{ asset: { symbol: 'asc' } }, { asset: { exchangeMic: 'asc' } }],
        select: {
          weightBps: true,
          asset: { select: { id: true, symbol: true, name: true, exchangeMic: true, type: true } },
        },
      },
    },
  });
  if (!portfolio) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
  return { portfolioId: portfolio.id, portfolioVersion: portfolio.version, items: portfolio.targetAllocations };
}

@Injectable()
export class TargetAllocationsService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  list(userId: string, id: string) {
    return this.db.$transaction(tx => readTargets(tx, userId, id), { isolationLevel: 'RepeatableRead' });
  }

  replace(userId: string, id: string, input: ReplaceTargetsDto) {

    // Transaction 처리(commit or rollback)
    return this.db.$transaction(async tx => {
      const portfolio = await lockPortfolio(tx, userId, id);
      if (portfolio.version !== input.expectedVersion) {
        throw new ConflictException({
          error: { code: 'STALE_VERSION', message: 'This portfolio has changed' },
          current: await readTargets(tx, userId, id),
        });
      }
      const rows = input.items.map(item => ({ portfolioId: id, assetId: item.assetId.toLowerCase(), weightBps: item.weightBps }));
      const assetIds = rows.map(row => row.assetId);
      if (new Set(assetIds).size !== rows.length || (rows.length && rows.reduce((sum, row) => sum + row.weightBps, 0) !== 10000)) {
        throw new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Targets must use distinct assets and total 100%' } });
      }
      if (rows.length && await tx.asset.count({ where: { id: { in: assetIds } } }) !== rows.length) {
        throw new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Unknown target asset' } });
      }
      await tx.targetAllocation.deleteMany({ where: { portfolioId: id } });
      if (rows.length) await tx.targetAllocation.createMany({ data: rows });
      await tx.portfolio.update({ where: { id }, data: { version: { increment: 1 } } });
      return readTargets(tx, userId, id);
    });
  }
}
