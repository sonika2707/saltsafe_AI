import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { parseSaltsString } from '../src/common/salts.parser';
import { AuditLogModel } from '../src/database/models/audit-log.model';
import { BrandModel } from '../src/database/models/brand.model';
import { ShareLinkModel } from '../src/database/models/share-link.model';

describe('Phase 8: Share Links & Doctor View (e2e)', () => {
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

    await BrandModel.create({
      brandName: 'Dolo 650',
      dosageForm: 'Tablet',
      manufacturer: 'Micro Labs',
      saltsRaw: 'Paracetamol 650mg',
      saltsJson: parseSaltsString('Paracetamol 650mg'),
      isDemoData: true,
    });
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('creates expiring share link, serves PII-free doctor view without auth, and refuses revoked or expired tokens', async () => {
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'shareowner@example.com',
        password: 'Password@123',
        displayName: 'Meera Iyer',
      })
      .expect(201);
    const token = reg.body.accessToken as string;

    const memberRes = await request(app.getHttpServer())
      .post('/family/members')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Amma Lakshmi', relationship: 'Mother', notes: 'Phone 9876543210' })
      .expect(201);
    const memberId = memberRes.body.id as string;

    const brand = await BrandModel.findOne({ where: { brandName: 'Dolo 650' } });
    await request(app.getHttpServer())
      .post(`/members/${memberId}/medicines`)
      .set('Authorization', `Bearer ${token}`)
      .send({ brandId: brand!.id, prescriber: 'Dr. Secret' })
      .expect(201);

    // 1. Create share link
    const shareRes = await request(app.getHttpServer())
      .post(`/share/${memberId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    const shareToken = shareRes.body.token as string;
    const shareId = shareRes.body.shareId as string;

    // 2. Access shared doctor view without Authorization header
    const doctorRes = await request(app.getHttpServer())
      .get(`/shared/${shareToken}`)
      .expect(200);

    expect(doctorRes.body.medicines).toHaveLength(1);
    expect(doctorRes.body.medicines[0].brandName).toBe('Dolo 650');
    expect(doctorRes.body.expiresAt).toBeDefined();
    expect(doctorRes.body.disclaimer).toContain('SaltSafe is a safety aid, not medical advice');
    // Ensure no personal contact details leak
    const rawJson = JSON.stringify(doctorRes.body);
    expect(rawJson).not.toContain('shareowner@example.com');
    expect(rawJson).not.toContain('9876543210');
    expect(rawJson).not.toContain('Amma Lakshmi');

    // Verify access was audited
    const accessedAudit = await AuditLogModel.findOne({
      where: { eventType: 'share_accessed', resourceId: shareId },
    });
    expect(accessedAudit).toBeTruthy();

    // 3. Revoke share link -> refused with 410
    await request(app.getHttpServer())
      .post(`/share/${shareId}/revoke`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    await request(app.getHttpServer()).get(`/shared/${shareToken}`).expect(410);

    // 4. Create second link and expire it -> refused with 410
    const share2Res = await request(app.getHttpServer())
      .post(`/share/${memberId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    await ShareLinkModel.update(
      { expiresAt: new Date(Date.now() - 60000) },
      { where: { id: share2Res.body.shareId } },
    );

    await request(app.getHttpServer()).get(`/shared/${share2Res.body.token}`).expect(410);
  });
});
