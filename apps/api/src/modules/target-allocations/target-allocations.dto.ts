import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsObject, IsUUID, Max, Min, ValidateNested } from 'class-validator';

class TargetWeightDto {
  @IsUUID()
  assetId!: string;

  @IsInt()
  @Min(1)
  @Max(10000)
  weightBps!: number;
}

export class ReplaceTargetsDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expectedVersion!: number;

  @IsArray()
  @ArrayMaxSize(10000)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => TargetWeightDto)
  items!: TargetWeightDto[];
}
