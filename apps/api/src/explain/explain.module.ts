import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { CheckModule } from '../check/check.module';
import { BrandModel } from '../database/models/brand.model';
import { InteractionModel } from '../database/models/interaction.model';
import { FamilyModule } from '../family/family.module';
import { ExplainController } from './explain.controller';
import { ExplainService } from './explain.service';

@Module({
  imports: [
    SequelizeModule.forFeature([BrandModel, InteractionModel]),
    CheckModule,
    FamilyModule,
  ],
  controllers: [ExplainController],
  providers: [ExplainService],
  exports: [ExplainService],
})
export class ExplainModule {}
