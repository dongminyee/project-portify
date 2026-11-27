import { Transform } from 'class-transformer';
import { IsInt, Min, Max, ValidateIf, IsOptional, IsString, IsUUID, Length, MaxLength, NotContains } from 'class-validator';

function trim({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

class PortfolioDescription {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @NotContains('\0')
  @MaxLength(1000)
  description?: string | null;
}

export class CreatePortfolioDto extends PortfolioDescription {
  @Transform(trim)
  @IsString()
  @NotContains('\0')
  @Length(1, 100)
  name!: string;
}

export class EditPortfolioDto extends PortfolioDescription {
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(trim)
  @IsString()
  @NotContains('\0')
  @Length(1, 100)
  name?: string;

  @IsInt()
  @Min(1)
  @Max(2147483647)
  expectedVersion!: number;
}

export class DeletePortfolioDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expectedVersion!: number;
}

export class PortfolioListDto {
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
