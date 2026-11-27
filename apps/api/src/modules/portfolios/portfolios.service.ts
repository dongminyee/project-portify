import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreatePortfolioDto, EditPortfolioDto } from './portfolio.dto';

const fields = { id: true, name: true, description: true, currency: true, version: true, createdAt: true } as const;
const pageSize = 20;

@Injectable()
export class PortfoliosService {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  create(userId: string, input: CreatePortfolioDto) {
    return this.db.portfolio.create({
      data: { userId, name: input.name, description: input.description || null },
      select: fields,
    });
  }

  async edit(userId: string, id: string, input: EditPortfolioDto) {
    if (input.name === undefined && input.description === undefined) {
      throw new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Provide a name or description' } });
    }
    const updated = await this.db.$transaction(async tx => {
      const { count } = await tx.portfolio.updateMany({
        where: { id, userId, version: input.expectedVersion },
        data: {
          name: input.name,
          description: input.description === undefined ? undefined : input.description || null,
          version: { increment: 1 },
        },
      });
      return count ? tx.portfolio.findUniqueOrThrow({ where: { id, userId }, select: fields }) : null;
    });
    if (updated) return updated;
    return this.throwError(userId, id);
  }

  // return: void
  async remove(userId: string, id: string, expectedVersion: number): Promise<void> {
    const result = await this.db.portfolio.deleteMany({ where: { id, userId, version: expectedVersion } });
    if (!result.count) await this.throwError(userId, id);
  }

  // userId도 함께 find -> 해당 user에 속한 portfolio가 아닌 경우 Error 처리
  async detail(userId: string, id: string) {
    const current = await this.db.portfolio.findUnique({ where: { id, userId }, select: fields });
    if (!current) throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
    return current;
  }

  // portfolio 존재 시 Version Error, 존재하지 않는 경우 NotFoundException
  // return: never
  private async throwError(userId: string, id: string): Promise<never> {
    const current = await this.detail(userId, id);
    throw new ConflictException({
      error: { code: 'STALE_VERSION', message: 'This portfolio has changed' }, current,
    });
  }

  async list(userId: string, cursor?: string) {
    //cursor에 해당하는 portfolio가 없는 경우
    if (cursor && !await this.db.portfolio.findUnique({ where: { id: cursor, userId }, select: { id: true } })) {
      throw new NotFoundException({ error: { code: 'NOT_FOUND', message: 'Portfolio not found' } });
    }

    // cursor 기반으로 21개를 가져와서 다음 page가 있는지 확인
    const rows = await this.db.portfolio.findMany({
      where: { userId }, select: fields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: pageSize + 1,
    });
    const items = rows.slice(0, pageSize);
    return { items, nextCursor: rows.length > pageSize ? items[pageSize - 1].id : null };
  }
}
