import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { CaregiverInviteModel } from '../database/models/caregiver-invite.model';
import { FamilyMemberModel } from '../database/models/family-member.model';
import { MemberMedicineModel } from '../database/models/member-medicine.model';
import { SafetyAlertModel } from '../database/models/safety-alert.model';
import { FamilyController } from './family.controller';
import { FamilyService } from './family.service';

@Module({
  imports: [
    SequelizeModule.forFeature([
      FamilyMemberModel,
      CaregiverInviteModel,
      MemberMedicineModel,
      SafetyAlertModel,
    ]),
  ],
  controllers: [FamilyController],
  providers: [FamilyService],
  exports: [FamilyService],
})
export class FamilyModule {}
