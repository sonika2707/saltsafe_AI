import {
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AuditService } from '../audit/audit.service';
import { AuthUserPayload } from '../auth/auth.types';
import { CheckService } from '../check/check.service';
import { randomTokenHex, sha256Hex } from '../common/hash.util';
import { ShareLinkModel } from '../database/models/share-link.model';
import { FamilyService } from '../family/family.service';
import { MedicineService } from '../medicine/medicine.service';

@Injectable()
export class ShareService {
  constructor(
    @InjectModel(ShareLinkModel)
    private readonly shareRepo: typeof ShareLinkModel,
    private readonly familyService: FamilyService,
    private readonly medicineService: MedicineService,
    private readonly checkService: CheckService,
    private readonly auditService: AuditService,
  ) {}

  async createShare(
    user: AuthUserPayload,
    memberId: string,
  ): Promise<{ shareId: string; token: string; expiresAt: string }> {
    const { member } = await this.familyService.assertMemberAccess(user.sub, memberId);

    const token = randomTokenHex(32);
    const tokenHash = sha256Hex(token);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const share = await this.shareRepo.create({
      familyMemberId: memberId,
      createdByUserId: user.sub,
      tokenHash,
      expiresAt,
      revokedAt: null,
      accessCount: 0,
      isDemoData: member.isDemoData,
    });

    await this.auditService.log({
      eventType: 'share_created',
      actorId: user.sub,
      resourceType: 'share_link',
      resourceId: share.id,
      metadata: { familyMemberId: memberId, expiresAt: expiresAt.toISOString() },
    });

    return {
      shareId: share.id,
      token,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async listShares(user: AuthUserPayload, memberId: string) {
    await this.familyService.assertMemberAccess(user.sub, memberId);
    const rows = await this.shareRepo.findAll({
      where: { familyMemberId: memberId },
      order: [['createdAt', 'DESC']],
    });

    const now = Date.now();
    return rows.map((row) => {
      let status: 'active' | 'expired' | 'revoked' = 'active';
      if (row.revokedAt) status = 'revoked';
      else if (row.expiresAt.getTime() < now) status = 'expired';

      return {
        id: row.id,
        familyMemberId: row.familyMemberId,
        expiresAt: row.expiresAt.toISOString(),
        revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
        accessCount: row.accessCount,
        status,
        createdAt: String(row.getDataValue('createdAt') ?? new Date().toISOString()),
      };
    });
  }

  async revokeShare(user: AuthUserPayload, shareId: string) {
    const share = await this.shareRepo.findByPk(shareId);
    if (!share) {
      throw new NotFoundException('Share link not found');
    }
    await this.familyService.assertMemberAccess(user.sub, share.familyMemberId);

    if (!share.revokedAt) {
      await share.update({ revokedAt: new Date() });
      await this.auditService.log({
        eventType: 'share_revoked',
        actorId: user.sub,
        resourceType: 'share_link',
        resourceId: share.id,
        metadata: { familyMemberId: share.familyMemberId },
      });
    }

    return { ok: true, id: share.id, revokedAt: share.revokedAt?.toISOString() };
  }

  async getSharedView(token: string) {
    const tokenHash = sha256Hex(token.trim());
    const share = await this.shareRepo.findOne({ where: { tokenHash } });
    if (!share) {
      throw new NotFoundException('Share link not found');
    }
    if (share.revokedAt) {
      throw new GoneException('This share link has been revoked');
    }
    if (share.expiresAt.getTime() < Date.now()) {
      throw new GoneException('This share link has expired');
    }

    await share.update({ accessCount: share.accessCount + 1 });
    await this.auditService.log({
      eventType: 'share_accessed',
      actorId: null,
      resourceType: 'share_link',
      resourceId: share.id,
      metadata: { familyMemberId: share.familyMemberId },
    });

    const [medicines, alerts] = await Promise.all([
      this.medicineService.getActiveMedicinesInternal(share.familyMemberId),
      this.checkService.getAlertsInternal(share.familyMemberId),
    ]);

    return {
      shareId: share.id,
      profileLabel: 'Shared Family Member',
      expiresAt: share.expiresAt.toISOString(),
      disclaimer:
        'SaltSafe is a safety aid, not medical advice. Please confirm with your doctor or pharmacist.',
      isDemoData: share.isDemoData || medicines.some((m) => m.isDemoData),
      medicines: medicines.map((m) => ({
        id: m.id,
        brandName: m.brandName,
        dosageForm: m.dosageForm,
        salts: m.salts,
        isDemoData: m.isDemoData,
      })),
      alerts: alerts.map((a) => ({
        id: a.id,
        alertType: a.alertType,
        severity: a.severity,
        title: a.title,
        ingredients: a.ingredients,
        brands: a.brands,
        totalStrength: a.totalStrength,
        summary: a.summary,
        source: a.source,
        explanations: a.explanations,
      })),
    };
  }
}
