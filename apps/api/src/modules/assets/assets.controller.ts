import { BadRequestException, Controller, Get, Header, Inject, Query, UseGuards, ValidationPipe } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, NotContains } from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { AccessGuard } from '../auth/access.guard';

class AssetSearchDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value) // trim
  @IsString()
  @MaxLength(100)
  @NotContains('\0')
  query?: string;

  @IsOptional()
  @IsUUID()
  cursor?: string;

  @Transform(({ value }: { value: unknown }) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value) // 정규표현식으로 숫자 확인 후 변환
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;
}

@Controller('assets')
@UseGuards(AccessGuard)
export class AssetsController {
  constructor(@Inject(PrismaService) private readonly db: PrismaService) {}

  // URL query를 validation
  @Get()
  @Header('Cache-Control', 'no-store')
  async search(@Query(new ValidationPipe({
    expectedType: AssetSearchDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
    exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Invalid asset search' } }),
  })) input: AssetSearchDto) {

    // query가 null/undefined가 아닌 경우 백슬래시, %, _ 를 모두 찾아서 백슬래시 추가(SQL LIKE에서 쓰이는 문자들이라서)
    const term = input.query?.replace(/[\\%_]/g, '\\$&');
    const match = { contains: term }; // MySQL 열의 대소문자 무시 collation으로 검색
    const rows = await this.db.asset.findMany({
      where: { isActive: true, ...(term && { OR: [{ symbol: match }, { name: match }] }) }, // query 존재하는 경우 symbol 혹은 name 포함 check
      select: { id: true, symbol: true, name: true, type: true, currency: true, exchangeMic: true },
      orderBy: [{ symbol: 'asc' }, { exchangeMic: 'asc' }],
      ...(input.cursor && { cursor: { id: input.cursor }, skip: 1 }), // cursor 기반 pagination
      take: input.limit + 1,
    });
    const items = rows.slice(0, input.limit);
    return { items, nextCursor: rows.length > input.limit ? items[input.limit - 1].id : null };
  }
}
