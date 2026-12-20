import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { GenuineBatchModel } from '../src/database/models/genuine-batch.model';

describe('Phase 7: QR Verification (e2e)', () => {
  let app: INestApplication;
  let sequelize: Sequelize;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    sequelize = app.get(Sequelize);
    await sequelize.sync({ force: true });

    await GenuineBatchModel.bulkCreate([
      {
        brandName: 'Dolo 650',
        batchNo: 'DL2601A',
        mfgDate: '2026-01-15',
        expDate: '2028-12-31',
        uniqueProductId: 'SS-DOLO-2026-0001',
        isDemoData: true,
      },
      {
        brandName: 'Glycomet-GP 1',
        batchNo: 'GL2401E',
        mfgDate: '2024-01-01',
        expDate: '2025-06-30',
        uniqueProductId: 'SS-GLYC-2024-EXPIRED',
        isDemoData: true,
      },
    ]);
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('returns verified, mismatch, unknown, and expired verdicts via POST /verify/qr', async () => {
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'verifyuser@example.com',
        password: 'Password@123',
        displayName: 'Verify Tester',
      })
      .expect(201);
    const token = reg.body.accessToken as string;

    const verified = await request(app.getHttpServer())
      .post('/verify/qr')
      .set('Authorization', `Bearer ${token}`)
      .send({
        qrPayload: 'SS-DOLO-2026-0001|Dolo 650|DL2601A|2026-01-15|2028-12-31',
        labelText: 'Dolo 650 Batch DL2601A EXP 12/2028',
      })
      .expect(201);
    expect(verified.body.verdict).toBe('verified');
    expect(verified.body.registryNote).toContain('Simulated manufacturer registry');

    const mismatch = await request(app.getHttpServer())
      .post('/verify/qr')
      .set('Authorization', `Bearer ${token}`)
      .send({
        qrPayload: 'SS-DOLO-2026-0001|Dolo 650|DL2601A|2026-01-15|2028-12-31',
        labelText: 'Dolo 650 Batch OTHER99 EXP 12/2028',
      })
      .expect(201);
    expect(mismatch.body.verdict).toBe('mismatch');
    expect(mismatch.body.mismatchedFields.length).toBeGreaterThan(0);

    const unknown = await request(app.getHttpServer())
      .post('/verify/qr')
      .set('Authorization', `Bearer ${token}`)
      .send({
        qrPayload: 'SS-NOT-IN-DB|Brand|B1|2026-01-01|2028-01-01',
        labelText: 'Brand B1 EXP 2028-01-01',
      })
      .expect(201);
    expect(unknown.body.verdict).toBe('unknown');

    const expired = await request(app.getHttpServer())
      .post('/verify/qr')
      .set('Authorization', `Bearer ${token}`)
      .send({
        qrPayload: 'SS-GLYC-2024-EXPIRED|Glycomet-GP 1|GL2401E|2024-01-01|2025-06-30',
        labelText: 'Glycomet-GP 1 Batch GL2401E EXP 06/2025',
      })
      .expect(201);
    expect(expired.body.verdict).toBe('expired');
  });
});
