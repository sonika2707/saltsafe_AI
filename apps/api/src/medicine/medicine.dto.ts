import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class AddMedicineDto {
  @IsOptional()
  @IsUUID()
  brandId?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  brandName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  dosageForm?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  saltsRaw?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  prescriber?: string;
}
