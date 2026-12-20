import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { FamilyMemberModel } from '../src/database/models/family-member.model';

describe('Phase 3: Auth, Family, Encryption, Audit (e2e)', () => {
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
  }, 30000);

  afterAll(async () => {
    await app.close();
  });

  it('supports auth, refresh rotation, encrypted family profiles, caregiver permissions, and tamper-evident audit chain', async () => {
    // 1. Register primary user and caregiver
    const ownerReg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'owner@example.com',
        password: 'Password@123',
        displayName: 'Ravi Kumar',
        role: 'user',
      })
      .expect(201);

    const caregiverReg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'care@example.com',
        password: 'Password@123',
        displayName: 'Priya Caregiver',
        role: 'caregiver',
      })
      .expect(201);

    const ownerToken = ownerReg.body.accessToken as string;
    const ownerRefresh1 = ownerReg.body.refreshToken as string;
    const caregiverToken = caregiverReg.body.accessToken as string;

    // 2. Refresh token rotation
    const refreshed = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: ownerRefresh1 })
      .expect(201);
    expect(refreshed.body.accessToken).toBeDefined();
    expect(refreshed.body.refreshToken).not.toBe(ownerRefresh1);

    // Reusing old refresh token fails and revokes session
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: ownerRefresh1 })
      .expect(401);

    // Re-login owner
    const ownerLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'owner@example.com', password: 'Password@123' })
      .expect(201);
    const activeOwnerToken = ownerLogin.body.accessToken as string;

    // 3. Create family member and verify raw DB encryption
    const memberRes = await request(app.getHttpServer())
      .post('/family/members')
      .set('Authorization', `Bearer ${activeOwnerToken}`)
      .send({ name: 'Amma Devi', relationship: 'Mother', notes: 'Diabetic' })
      .expect(201);
    const memberId = memberRes.body.id as string;

    const rawMember = (await FamilyMemberModel.findByPk(memberId, {
      raw: true,
    })) as unknown as Record<string, unknown>;
    expect(rawMember).toBeTruthy();
    const cipherVal = String(rawMember.encryptedProfile ?? rawMember.encrypted_profile ?? '');
    expect(JSON.stringify(rawMember)).not.toContain('Amma Devi');
    expect(cipherVal.split(':')).toHaveLength(3);

    // Caregiver cannot access ungranted profile or create profiles
    await request(app.getHttpServer())
      .get(`/family/members/${memberId}`)
      .set('Authorization', `Bearer ${caregiverToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/family/members')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ name: 'Test', relationship: 'Father' })
      .expect(403);

    // 4. Invite & accept caregiver flow
    const inviteRes = await request(app.getHttpServer())
      .post(`/family/members/${memberId}/invite`)
      .set('Authorization', `Bearer ${activeOwnerToken}`)
      .send({ caregiverEmail: 'care@example.com' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/family/invites/accept')
      .set('Authorization', `Bearer ${caregiverToken}`)
      .send({ token: inviteRes.body.token })
      .expect(201);

    const caregiverView = await request(app.getHttpServer())
      .get(`/family/members/${memberId}`)
      .set('Authorization', `Bearer ${caregiverToken}`)
      .expect(200);
    expect(caregiverView.body.name).toBe('Amma Devi');
    expect(caregiverView.body.accessRole).toBe('caregiver');

    // 5. Audit chain verification (intact, then tampered)
    const verifyOk = await request(app.getHttpServer())
      .get('/audit/verify')
      .set('Authorization', `Bearer ${activeOwnerToken}`)
      .expect(200);
    expect(verifyOk.body.intact).toBe(true);
    expect(verifyOk.body.totalRecords).toBeGreaterThanOrEqual(4);

    // Tamper with row seq=2 in audit_log
    await sequelize.query(`UPDATE audit_log SET event_type = 'tampered' WHERE seq = 2;`);

    const verifyBroken = await request(app.getHttpServer())
      .get('/audit/verify')
      .set('Authorization', `Bearer ${activeOwnerToken}`)
      .expect(200);
    expect(verifyBroken.body.intact).toBe(false);
    expect(verifyBroken.body.brokenAtSeq).toBe(2);
  });
});
