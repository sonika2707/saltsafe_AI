import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { parseSaltsString } from '../src/common/salts.parser';
import { BrandModel } from '../src/database/models/brand.model';
import { InteractionModel } from '../src/database/models/interaction.model';

describe('Phase 5: Duplicate & Interaction Checks (e2e)', () => {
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
        brandName: 'Combiflam',
        dosageForm: 'Tablet',
        manufacturer: 'Sanofi',
        saltsRaw: 'Ibuprofen 400mg; Paracetamol 325mg',
        saltsJson: parseSaltsString('Ibuprofen 400mg; Paracetamol 325mg'),
        isDemoData: true,
      },
      {
        brandName: 'Ecosprin 75',
        dosageForm: 'Tablet',
        manufacturer: 'USV',
        saltsRaw: 'Aspirin 75mg',
        saltsJson: parseSaltsString('Aspirin 75mg'),
        isDemoData: true,
      },
    ]);

    await InteractionModel.create({
      ingredientA: 'Aspirin',
      ingredientB: 'Ibuprofen',
      type: 'drug-drug',
      severity: 'moderate',
      summary: 'Ibuprofen can interfere with low-dose aspirin and increase stomach bleeding risk.',
      source: 'FDA Drug Safety Communication / DailyMed',
      isDemoData: true,
    });
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('detects duplicate paracetamol and ibuprofen+aspirin interaction on POST /check/:memberId', async () => {
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'checkuser@example.com',
        password: 'Password@123',
        displayName: 'Check Tester',
      })
      .expect(201);
    const token = reg.body.accessToken as string;

    const memberRes = await request(app.getHttpServer())
      .post('/family/members')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Amma', relationship: 'Mother' })
      .expect(201);
    const memberId = memberRes.body.id as string;

    const brands = await BrandModel.findAll();
    for (const b of brands) {
      await request(app.getHttpServer())
        .post(`/members/${memberId}/medicines`)
        .set('Authorization', `Bearer ${token}`)
        .send({ brandId: b.id, prescriber: 'Dr. Test' })
        .expect(201);
    }

    const checkRes = await request(app.getHttpServer())
      .post(`/check/${memberId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    expect(checkRes.body.duplicates).toHaveLength(1);
    expect(checkRes.body.duplicates[0].ingredient).toBe('Paracetamol');
    expect(checkRes.body.duplicates[0].totalListedStrength).toBe('975mg');

    expect(checkRes.body.interactions).toHaveLength(1);
    expect(checkRes.body.interactions[0].severity).toBe('moderate');
    expect(checkRes.body.alerts).toHaveLength(2);
  });
});
