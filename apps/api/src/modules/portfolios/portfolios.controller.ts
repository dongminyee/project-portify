import { BadRequestException, Body, Controller, Delete, Get, Header, HttpCode, Inject, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards, ValidationPipe } from '@nestjs/common';
import { AccessGuard, type AuthenticatedRequest } from '../auth/access.guard';
import { AuthRequestGuard } from '../auth/auth-request.guard';
import { CreatePortfolioDto, DeletePortfolioDto, EditPortfolioDto, PortfolioListDto } from './portfolio.dto';
import { PortfoliosService } from './portfolios.service';

const validation = {
  transform: true, whitelist: true, forbidNonWhitelisted: true,
  exceptionFactory: () => new BadRequestException({ error: { code: 'INVALID_INPUT', message: 'Invalid portfolio input' } }),
};

@Controller('portfolios')
@UseGuards(AccessGuard)
export class PortfoliosController {
  constructor(@Inject(PortfoliosService) private readonly portfolioService: PortfoliosService) {}

  // URL query에서 cursor기반 pagination
  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Req() request: AuthenticatedRequest,
    @Query(new ValidationPipe({ ...validation, expectedType: PortfolioListDto })) query: PortfolioListDto) {
    return this.portfolioService.list(request.user.id, query.cursor);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  detail(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.portfolioService.detail(request.user.id, id);
  }

  @Post()
  @UseGuards(AuthRequestGuard)
  @Header('Cache-Control', 'no-store')
  create(@Req() request: AuthenticatedRequest,
    @Body(new ValidationPipe({ ...validation, expectedType: CreatePortfolioDto })) input: CreatePortfolioDto) {
    return this.portfolioService.create(request.user.id, input);
  }

  @Patch(':id')
  @UseGuards(AuthRequestGuard)
  @Header('Cache-Control', 'no-store')
  edit(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ValidationPipe({ ...validation, expectedType: EditPortfolioDto })) input: EditPortfolioDto) {
    return this.portfolioService.edit(request.user.id, id, input);
  }

  @Delete(':id')
  @HttpCode(204)
  @UseGuards(AuthRequestGuard)
  @Header('Cache-Control', 'no-store')
  remove(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ValidationPipe({ ...validation, expectedType: DeletePortfolioDto })) input: DeletePortfolioDto) {
    return this.portfolioService.remove(request.user.id, id, input.expectedVersion);
  }
}
