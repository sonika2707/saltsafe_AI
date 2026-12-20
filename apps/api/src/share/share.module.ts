import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { CheckModule } from '../check/check.module';
import { ShareLinkModel } from '../database/models/share-link.model';
import { FamilyModule } from '../family/family.module';
import { MedicineModule } from '../medicine/medicine.module';
import { ShareController } from './share.controller';
import { ShareService } from './share.service';

@Module({
  imports: [
    SequelizeModule.forFeature([ShareLinkModel]),
    FamilyModule,
    MedicineModule,
    CheckModule,
  ],
  controllers: [ShareController],
  providers: [ShareService],
  exports: [ShareService],
})
export class ShareModule {}
