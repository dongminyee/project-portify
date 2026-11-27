import { lockPortfolio } from '../portfolios/lock-portfolio';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { createHash } from 'node:crypto';
import type { Prisma, Transaction } from '../../generated/prisma/client';
import { CreateTransactionDto } from './create-transaction.dto';
import { EditTransactionDto } from './edit-transaction.dto';
import { ListTransactionsDto } from './list-transactions.dto';
import { parseTradeAmounts, validateAssetHistory } from './trade-validation';

// Transaction: schema에서의 Trade type
function publicTrade(trade: Transaction) {
  return {
    // toFixed(): 부동소수점 오차 문제 때문에 string으로 변환
    id: trade.id, portfolioId: trade.portfolioId, assetId: trade.assetId, side: trade.side,
    quantity: trade.quantity.toFixed(), unitPrice: trade.unitPrice.toFixed(), fee: trade.fee.toFixed(),
    executedAt: trade.executedAt, clientRequestId: trade.clientRequestId, version: trade.version,
  };
}

// trade 내용 pick
type TradeValues = Pick<Transaction, 'assetId' | 'side' | 'executedAt' | 'quantity' | 'unitPrice' | 'fee'>;

function creationFingerprint(trade: TradeValues) {
  const fields = [trade.assetId, trade.side, trade.executedAt.toISOString(),
    trade.quantity.toFixed(), trade.unitPrice.toFixed(), trade.fee.toFixed()];

  // string 변환 후 해당 trade에 대한 hash 반환
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}

function executionTime(value: string) {
  const executedAt = new Date(value);

  // Date 객체로 변환 후 trade 시간이 미래이면 exception 처리
  if (!Number.isFinite(executedAt.getTime()) || executedAt.getTime() > Date.now()) {
    throw new BadRequestException({ error: { code: 'INVALID_INPUT', field: 'executedAt', message: 'Expected a valid past or present execution time' } });
  }
  return executedAt;
}

// edit과 remove에서 사용
// 한 transaction내에서 찾으려는 행에 lock을 걸고 target trade의 version이 expectedVersion과 일치하는지 확인
async function lockCurrentTrade(tx: Prisma.TransactionClient, userId: string, portfolioId: string, id: string, expectedVersion: number) {
  const portfolio = await lockPortfolio(tx, userId, portfolioId);
  const current = await tx.transaction.findUnique({ where: { id, portfolioId } });
  if (!current) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Trade not found' } });
  if (current.version !== expectedVersion) {
    throw new ConflictException({ error: { code: 'STALE_VERSION', message: 'This trade has changed' },
      current: { ...publicTrade(current), portfolioVersion: portfolio.version } });
  }
  return current;
}

// trade하려는 asset 조회 후 active 상태인지 확인
async function requireActiveAsset(tx: Prisma.TransactionClient, assetId: string) {
  const asset = await tx.asset.findUnique({ where: { id: assetId }, select: { isActive: true } });

  // undefined이어도 exception 처리
  if (!asset?.isActive) throw new BadRequestException({ error: { code: 'INVALID_INPUT', field: 'assetId', message: 'Choose an active asset' } });
}

@Injectable()
export class TransactionsService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  async list(userId: string, portfolioId: string, { assetId, cursor, limit }: ListTransactionsDto) {
    // cursor가 중간에 삭제될 수도 있어 list 조회 역시 transaction 처리(trade 삭제되어도 같은 데이터 read)
    // RepeatableRead 설정 (삭제되어도 스냅샷 그대로 read)
    return this.db.$transaction(async tx => {
      // find target portfolio(해당 portfolio가 user에 해당하는지 함께 확인)
      const portfolio = await tx.portfolio.findUnique({ where: { id: portfolioId, userId }, select: { id: true } });
      if (!portfolio) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });

      // cursor 존재 여부 확인
      const cond = { portfolioId, assetId };
      if (cursor && !await tx.transaction.findUnique({ where: { id: cursor, ...cond }, select: { id: true } })) {
        throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Trade cursor not found' } });
      }

      // prisma 문법 -> include로 FK인 assetId 이용해서 asset 정보도 가져옴
      const rows = await tx.transaction.findMany({
        where:cond, orderBy: [{ executedAt: 'desc' }, { ledgerOrder: 'desc' }],
        include: { asset: { select: { symbol: true, name: true, exchangeMic: true, type: true } } },
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        take: limit + 1,
      });

      // 프론트에 전달되는 형식
      const items = rows.slice(0, limit).map(trade => ({ ...publicTrade(trade), asset: trade.asset }));
      return { items, nextCursor: rows.length > limit ? items[limit - 1].id : null };
    }, { isolationLevel: 'RepeatableRead' });
  }

  async create(userId: string, portfolioId: string, input: CreateTransactionDto) {
    const amounts = parseTradeAmounts(input);
    const executedAt = executionTime(input.executedAt);
    const { side, clientRequestId } = input; // clientRequestId는 해당 portfolio에서 유일(프론트에서의 중복된 요청 체크용)
    const assetId = input.assetId.toLowerCase();


    return this.db.$transaction(async tx => {
      const portfolio = await lockPortfolio(tx, userId, portfolioId);

      // Prisma -> Compound Unique Key
      const existing = await tx.transaction.findUnique({
        where: { portfolioId_clientRequestId: { portfolioId, clientRequestId } },
      });

      if (existing) {
        // DB에 저장되지 않았으면 함수 호출
        const original = existing.creationFingerprint ?? creationFingerprint(existing);

        // id가 같은데 trade 내용이 다르면 exception 처리
        if (original !== creationFingerprint({ assetId, side, executedAt, ...amounts })) {
          throw new ConflictException({ error: { code: 'IDEMPOTENCY_CONFLICT', message: 'This request ID already identifies a different trade' } });
        }
        // 내용이 같으면 기존 trade 반환
        return { ...publicTrade(existing), portfolioVersion: portfolio.version };
      }

      // version이 일치하는지 check
      if (portfolio.version !== input.expectedVersion) {
        throw new ConflictException({ error: { code: 'STALE_VERSION', message: 'This portfolio has changed' }, current: portfolio });
      }
      await requireActiveAsset(tx, assetId);
      const trade = await tx.transaction.create({ data: { portfolioId, assetId, clientRequestId, side, executedAt, ...amounts } });
      await validateAssetHistory(tx, portfolioId, assetId);

      // 생성 후 portfolio version update
      const updated = await tx.portfolio.update({ where: { id: portfolioId }, data: { version: { increment: 1 } }, select: { version: true } });
      return { ...publicTrade(trade), portfolioVersion: updated.version };
    });
  }

  async edit(userId: string, portfolioId: string, id: string, input: EditTransactionDto) {
    const { expectedVersion, ...changes } = input;

    // list 변환 후 하나라도 수정할 거(undefined) 있는지 check
    if (!Object.values(changes).some(value => value !== undefined)) {
      throw new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Provide a trade field to change' } });
    }

    return this.db.$transaction(async tx => {
      // lock 걸고 version 비교
      const current = await lockCurrentTrade(tx, userId, portfolioId, id, expectedVersion);

      // assetId를 바꾸는 게 아니면 현재 asset 유지
      const assetId = changes.assetId?.toLowerCase() ?? current.assetId;
      
      if (assetId !== current.assetId) await requireActiveAsset(tx, assetId);
      // 바꾸는 값 제외하고 현재 값 유지
      const amounts = parseTradeAmounts({
        quantity: changes.quantity ?? current.quantity.toFixed(),
        unitPrice: changes.unitPrice ?? current.unitPrice.toFixed(),
        fee: changes.fee ?? current.fee.toFixed(),
      });

      // creation hash는 유지 -> 중복 create 방지
      // trade의 version 증가
      const trade = await tx.transaction.update({ where: { id }, data: {
        assetId, side: changes.side, ...amounts,
        executedAt: changes.executedAt === undefined ? undefined : executionTime(changes.executedAt),
        creationFingerprint: current.creationFingerprint ?? creationFingerprint(current),
        version: { increment: 1 },
      } });
      await validateAssetHistory(tx, portfolioId, current.assetId);
      // 종목을 바꿔버린 경우 그 종목에 대한 validation
      // portfolio의 version 증가
      if (assetId !== current.assetId) await validateAssetHistory(tx, portfolioId, assetId);
      const updated = await tx.portfolio.update({ where: { id: portfolioId }, data: { version: { increment: 1 } }, select: { version: true } });
      return { ...publicTrade(trade), portfolioVersion: updated.version };
    });
  }

  async remove(userId: string, portfolioId: string, id: string, expectedVersion: number): Promise<void> {
    await this.db.$transaction(async tx => {
      // target 행 lock
      const current = await lockCurrentTrade(tx, userId, portfolioId, id, expectedVersion);
      await tx.transaction.delete({ where: { id } });
      await validateAssetHistory(tx, portfolioId, current.assetId);
      await tx.portfolio.update({ where: { id: portfolioId }, data: { version: { increment: 1 } }, select: { id: true } });
    });
  }
}
