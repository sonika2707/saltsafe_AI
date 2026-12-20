import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { BrandModel } from '../database/models/brand.model';
import { MemberMedicineModel } from '../database/models/member-medicine.model';
import { FamilyModule } from '../family/family.module';
import { MedicineController } from './medicine.controller';
import { MedicineService } from './medicine.service';

@Module({
  imports: [SequelizeModule.forFeature([MemberMedicineModel, BrandModel]), FamilyModule],
  controllers: [MedicineController],
  providers: [MedicineService],
  exports: [MedicineService],
})
export class MedicineModule {}
