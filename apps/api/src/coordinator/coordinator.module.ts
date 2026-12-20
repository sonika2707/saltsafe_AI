import { Module } from '@nestjs/common';
import { CheckModule } from '../check/check.module';
import { ExplainModule } from '../explain/explain.module';
import { MedicineModule } from '../medicine/medicine.module';
import { ScanModule } from '../scan/scan.module';
import { CoordinatorController } from './coordinator.controller';
import { CoordinatorService } from './coordinator.service';

@Module({
  imports: [ScanModule, MedicineModule, CheckModule, ExplainModule],
  controllers: [CoordinatorController],
  providers: [CoordinatorService],
  exports: [CoordinatorService],
})
export class CoordinatorModule {}
