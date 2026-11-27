import { IsIn, IsInt, IsISO8601, IsString, IsUUID, Matches, Max, Min, ValidateIf } from 'class-validator';

export class CreateTransactionDto {
  @IsUUID()
  assetId!: string;

  @IsUUID()
  clientRequestId!: string;

  @IsIn(['BUY', 'SELL'])
  side!: 'BUY' | 'SELL';

  @IsString()
  quantity!: string;

  @IsString()
  unitPrice!: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  fee?: string;

  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/)
  executedAt!: string;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  expectedVersion!: number;
}
