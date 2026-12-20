import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { InteractionModel } from '../database/models/interaction.model';
import { SafetyAlertModel } from '../database/models/safety-alert.model';
import { FamilyModule } from '../family/family.module';
import { MedicineModule } from '../medicine/medicine.module';
import { CheckController } from './check.controller';
import { CheckService } from './check.service';
import { DuplicateAgentService } from './duplicate-agent.service';
import { InteractionAgentService } from './interaction-agent.service';

@Module({
  imports: [
    SequelizeModule.forFeature([InteractionModel, SafetyAlertModel]),
    FamilyModule,
    MedicineModule,
  ],
  controllers: [CheckController],
  providers: [DuplicateAgentService, InteractionAgentService, CheckService],
  exports: [DuplicateAgentService, InteractionAgentService, CheckService],
})
export class CheckModule {}
