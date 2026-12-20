import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class ScanTextDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  text: string;

  @IsOptional()
  @IsUUID()
  familyMemberId?: string;
}

export class ScanImageBodyDto {
  @IsOptional()
  @IsUUID()
  familyMemberId?: string;
}
