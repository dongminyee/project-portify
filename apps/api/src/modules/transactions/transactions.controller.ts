import { BadRequestException, Body, Controller, Delete, Get, Header, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, ValidationPipe } from '@nestjs/common';
import { AccessGuard, type AuthenticatedRequest } from '../auth/access.guard';
import { AuthRequestGuard } from '../auth/auth-request.guard';
import { CreateTransactionDto } from './create-transaction.dto';
import { EditTransactionDto } from './edit-transaction.dto';
import { ListTransactionsDto } from './list-transactions.dto';
import { TradeVersionDto } from './trade-version.dto';
import { TransactionsService } from './transactions.service';

// 해당 id portfolio의 trade 기록
@Controller('portfolios/:id/transactions')
@UseGuards(AccessGuard)
export class TransactionsController {
  constructor(@Inject(TransactionsService) private readonly transactionService: TransactionsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) portfolioId: string,
    @Query(new ValidationPipe({
      expectedType: ListTransactionsDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
      exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Invalid trade history query' } }),
    })) query: ListTransactionsDto,
  ) {
    return this.transactionService.list(request.user.id, portfolioId, query);
  }

  @Post()
  @UseGuards(AuthRequestGuard)
  @Header('Cache-Control', 'no-store')
  create(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) portfolioId: string,
    @Body(new ValidationPipe({
      expectedType: CreateTransactionDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
      exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Invalid trade input' } }),
    })) input: CreateTransactionDto,
  ) {
    return this.transactionService.create(request.user.id, portfolioId, input);
  }

  // 해당 trade id 수정
  @Patch(':transactionId')
  @UseGuards(AuthRequestGuard)
  @Header('Cache-Control', 'no-store')
  edit(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) portfolioId: string,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
    @Body(new ValidationPipe({
      expectedType: EditTransactionDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
      exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Invalid trade correction' } }),
    })) input: EditTransactionDto,
  ) {
    return this.transactionService.edit(request.user.id, portfolioId, transactionId, input);
  }

  // 해당 trade id 삭제
  @Delete(':transactionId')
  @HttpCode(204)
  @UseGuards(AuthRequestGuard)
  @Header('Cache-Control', 'no-store')
  remove(
    @Req() request: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) portfolioId: string,
    @Param('transactionId', new ParseUUIDPipe()) transactionId: string,
    @Body(new ValidationPipe({
      expectedType: TradeVersionDto, transform: true, whitelist: true, forbidNonWhitelisted: true,
      exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Expected a valid trade version' } }),
    })) input: TradeVersionDto,
  ) {
    return this.transactionService.remove(request.user.id, portfolioId, transactionId, input.expectedVersion);
  }
}
