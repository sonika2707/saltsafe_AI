import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { BrandModel } from '../database/models/brand.model';
import { ScanRecordModel } from '../database/models/scan-record.model';
import { FamilyModule } from '../family/family.module';
import { ScanController } from './scan.controller';
import { ScanService } from './scan.service';

@Module({
  imports: [SequelizeModule.forFeature([ScanRecordModel, BrandModel]), FamilyModule],
  controllers: [ScanController],
  providers: [ScanService],
  exports: [ScanService],
})
export class ScanModule {}
