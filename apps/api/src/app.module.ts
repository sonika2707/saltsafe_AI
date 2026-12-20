import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CheckModule } from './check/check.module';
import { CommonModule } from './common/common.module';
import { CoordinatorModule } from './coordinator/coordinator.module';
import { DatabaseModule } from './database/database.module';
import { ExplainModule } from './explain/explain.module';
import { FamilyModule } from './family/family.module';
import { HealthModule } from './health/health.module';
import { MedicineModule } from './medicine/medicine.module';
import { ScanModule } from './scan/scan.module';
import { ShareModule } from './share/share.module';
import { VerifyModule } from './verify/verify.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 100,
      },
    ]),
    CommonModule,
    DatabaseModule,
    AuditModule,
    AuthModule,
    FamilyModule,
    ScanModule,
    MedicineModule,
    CheckModule,
    ExplainModule,
    CoordinatorModule,
    VerifyModule,
    ShareModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
