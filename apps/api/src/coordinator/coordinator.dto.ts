import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsIn, IsOptional, ValidateNested } from 'class-validator';
import { AddMedicineDto } from '../medicine/medicine.dto';

export class ConfirmAndCheckDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AddMedicineDto)
  confirmations: AddMedicineDto[];

  @IsOptional()
  @IsIn(['en', 'ta', 'hi'])
  lang?: 'en' | 'ta' | 'hi';
}
