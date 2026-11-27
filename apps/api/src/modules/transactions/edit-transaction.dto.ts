import { IsIn, IsISO8601, IsString, IsUUID, Matches, ValidateIf } from 'class-validator';

import { TradeVersionDto } from './trade-version.dto';

export class EditTransactionDto extends TradeVersionDto {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsUUID()
  assetId?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsIn(['BUY', 'SELL'])
  side?: 'BUY' | 'SELL';

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  quantity?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  unitPrice?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  fee?: string;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/)
  executedAt?: string;
}
