import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { GeminiService } from '../src/common/gemini.service';
import { sha256Hex } from '../src/common/hash.util';
import { parseSaltsString } from '../src/common/salts.parser';
import { BrandModel } from '../src/database/models/brand.model';
import { MemberMedicineModel } from '../src/database/models/member-medicine.model';
import { ScanRecordModel } from '../src/database/models/scan-record.model';

describe('Phase 4: Scan, Matching & Encrypted Medicines (e2e)', () => {
  let app: INestApplication;
  let sequelize: Sequelize;

  const mockGemini = {
    isConfigured: true,
    modelName: 'gemini-2.0-flash',
    extractMedicinesFromText: jest.fn(async (maskedText: string) => ({
      medicines: [
        {
          brand_text: maskedText.includes('dolo 650') ? 'dolo 650' : maskedText,
          strength_text: '650mg',
          confidence: 0.92,
        },
      ],
    })),
    extractMedicinesFromImage: jest.fn(async () => ({
      medicines: [{ brand_text: 'Dolo 650', strength_text: '650mg', confidence: 0.96 }],
    })),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(GeminiService)
      .useValue(mockGemini)
      .compile();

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
    await sequelize.query('CREATE EXTENSION IF NOT EXISTS pg_trgm;');
    await BrandModel.bulkCreate([
      {
        brandName: 'Dolo 650',
        dosageForm: 'Tablet',
        manufacturer: 'Micro Labs',
        saltsRaw: 'Paracetamol 650mg',
        saltsJson: parseSaltsString('Paracetamol 650mg'),
        isDemoData: true,
      },
      {
        brandName: 'Crocin Advance',
        dosageForm: 'Tablet',
        manufacturer: 'Haleon',
        saltsRaw: 'Paracetamol 500mg',
        saltsJson: parseSaltsString('Paracetamol 500mg'),
        isDemoData: true,
      },
    ]);
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('masks PII before Gemini, matches dolo 650 top candidate, stores only image SHA-256, and encrypts confirmed medicines', async () => {
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'scanuser@example.com',
        password: 'Password@123',
        displayName: 'Karthik Rao',
      })
      .expect(201);
    const token = reg.body.accessToken as string;

    const memberRes = await request(app.getHttpServer())
      .post('/family/members')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Amma', relationship: 'Mother' })
      .expect(201);
    const memberId = memberRes.body.id as string;

    // 1. Scan text with PII
    const scanTextRes = await request(app.getHttpServer())
      .post('/scan/text')
      .set('Authorization', `Bearer ${token}`)
      .send({
        familyMemberId: memberId,
        text: 'Patient: Amma, Phone 9876543210, dolo 650',
      })
      .expect(201);

    expect(scanTextRes.body.privacyMasked).toBe(true);
    expect(mockGemini.extractMedicinesFromText).toHaveBeenCalledWith(
      expect.not.stringContaining('9876543210'),
    );
    expect(mockGemini.extractMedicinesFromText).toHaveBeenCalledWith(
      expect.not.stringContaining('Amma'),
    );
    expect(scanTextRes.body.items[0].candidates[0].brandName).toBe('Dolo 650');
    expect(scanTextRes.body.items[0].candidates[0].score).toBeGreaterThanOrEqual(0.35);

    // Never auto-accepted: active medicines still 0
    const beforeConfirm = await request(app.getHttpServer())
      .get(`/members/${memberId}/medicines`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(beforeConfirm.body).toHaveLength(0);

    // 2. Scan image: reject non-image, accept PNG, store only SHA-256
    await request(app.getHttpServer())
      .post('/scan/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('not an image'), {
        filename: 'fake.txt',
        contentType: 'text/plain',
      })
      .expect(400);

    const pngHeader = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const expectedHash = sha256Hex(pngHeader);

    const scanImgRes = await request(app.getHttpServer())
      .post('/scan/image')
      .set('Authorization', `Bearer ${token}`)
      .field('familyMemberId', memberId)
      .attach('image', pngHeader, { filename: 'strip.png', contentType: 'image/png' })
      .expect(201);

    expect(scanImgRes.body.imageSha256).toBe(expectedHash);
    expect(scanImgRes.body.items[0].candidates[0].brandName).toBe('Dolo 650');

    const storedScan = await ScanRecordModel.findByPk(scanImgRes.body.scanId);
    expect(storedScan?.imageSha256).toBe(expectedHash);

    // 3. Confirm medicine -> stored encrypted at rest
    const brandId = scanTextRes.body.items[0].candidates[0].id as string;
    const addedRes = await request(app.getHttpServer())
      .post(`/members/${memberId}/medicines`)
      .set('Authorization', `Bearer ${token}`)
      .send({ brandId, prescriber: 'Dr. Rao' })
      .expect(201);

    expect(addedRes.body.brandName).toBe('Dolo 650');

    const rawMed = (await MemberMedicineModel.findByPk(addedRes.body.id, {
      raw: true,
    })) as unknown as Record<string, unknown>;
    expect(JSON.stringify(rawMed)).not.toContain('Dolo 650');
    expect(JSON.stringify(rawMed)).not.toContain('Paracetamol');
  });
});
