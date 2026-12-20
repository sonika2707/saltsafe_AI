import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AuditService } from '../audit/audit.service';
import { AuthUserPayload } from '../auth/auth.types';
import { EncryptionService } from '../common/encryption.service';
import { randomTokenHex, sha256Hex } from '../common/hash.util';
import { CaregiverInviteModel } from '../database/models/caregiver-invite.model';
import { FamilyMemberModel } from '../database/models/family-member.model';
import { MemberMedicineModel } from '../database/models/member-medicine.model';
import { SafetyAlertModel } from '../database/models/safety-alert.model';
import { AcceptInviteDto, CreateFamilyMemberDto, InviteCaregiverDto } from './family.dto';

export interface DecryptedMemberProfile {
  name: string;
  relationship: string;
  notes?: string;
}

export interface FamilyMemberView {
  id: string;
  name: string;
  relationship: string;
  notes: string;
  accessRole: 'owner' | 'caregiver';
  isDemoData: boolean;
  medicineCount: number;
  alertCounts: {
    major: number;
    moderate: number;
    minor: number;
  };
}

@Injectable()
export class FamilyService {
  constructor(
    @InjectModel(FamilyMemberModel)
    private readonly memberRepo: typeof FamilyMemberModel,
    @InjectModel(CaregiverInviteModel)
    private readonly inviteRepo: typeof CaregiverInviteModel,
    @InjectModel(MemberMedicineModel)
    private readonly medicineRepo: typeof MemberMedicineModel,
    @InjectModel(SafetyAlertModel)
    private readonly alertRepo: typeof SafetyAlertModel,
    private readonly encryptionService: EncryptionService,
    private readonly auditService: AuditService,
  ) {}

  async listMembers(user: AuthUserPayload): Promise<FamilyMemberView[]> {
    const owned =
      user.role === 'user'
        ? await this.memberRepo.findAll({ where: { ownerUserId: user.sub } })
        : [];

    const grantedInvites = await this.inviteRepo.findAll({
      where: { caregiverUserId: user.sub, status: 'accepted' },
    });
    const grantedIds = grantedInvites.map((i) => i.familyMemberId);
    const grantedMembers =
      grantedIds.length > 0
        ? await this.memberRepo.findAll({ where: { id: grantedIds } })
        : [];

    const seen = new Set<string>();
    const combined: Array<{ model: FamilyMemberModel; accessRole: 'owner' | 'caregiver' }> = [];
    for (const m of owned) {
      seen.add(m.id);
      combined.push({ model: m, accessRole: 'owner' });
    }
    for (const m of grantedMembers) {
      if (!seen.has(m.id)) {
        seen.add(m.id);
        combined.push({ model: m, accessRole: 'caregiver' });
      }
    }

    return Promise.all(
      combined.map(({ model, accessRole }) => this.toView(model, accessRole)),
    );
  }

  async createMember(user: AuthUserPayload, dto: CreateFamilyMemberDto): Promise<FamilyMemberView> {
    if (user.role !== 'user') {
      throw new ForbiddenException('Only primary users can create family member profiles');
    }

    const encryptedProfile = this.encryptionService.encryptJson({
      name: dto.name.trim(),
      relationship: dto.relationship.trim(),
      notes: dto.notes?.trim() ?? '',
    } satisfies DecryptedMemberProfile);

    const created = await this.memberRepo.create({
      ownerUserId: user.sub,
      encryptedProfile,
      isDemoData: false,
    });

    await this.auditService.log({
      eventType: 'family_member_created',
      actorId: user.sub,
      resourceType: 'family_member',
      resourceId: created.id,
      metadata: { relationship: dto.relationship.trim() },
    });

    return this.toView(created, 'owner');
  }

  async getMember(user: AuthUserPayload, memberId: string): Promise<FamilyMemberView> {
    const { member, accessRole } = await this.assertMemberAccess(user.sub, memberId);
    return this.toView(member, accessRole);
  }

  async assertMemberAccess(
    userId: string,
    memberId: string,
  ): Promise<{ member: FamilyMemberModel; accessRole: 'owner' | 'caregiver' }> {
    const member = await this.memberRepo.findByPk(memberId);
    if (!member) {
      throw new NotFoundException('Family member not found');
    }
    if (member.ownerUserId === userId) {
      return { member, accessRole: 'owner' };
    }
    const invite = await this.inviteRepo.findOne({
      where: {
        familyMemberId: memberId,
        caregiverUserId: userId,
        status: 'accepted',
      },
    });
    if (!invite) {
      throw new ForbiddenException('You do not have access to this family member profile');
    }
    return { member, accessRole: 'caregiver' };
  }

  async assertOwnerAccess(userId: string, memberId: string): Promise<FamilyMemberModel> {
    const member = await this.memberRepo.findByPk(memberId);
    if (!member) {
      throw new NotFoundException('Family member not found');
    }
    if (member.ownerUserId !== userId) {
      throw new ForbiddenException('Only the profile owner can perform this action');
    }
    return member;
  }

  async inviteCaregiver(
    user: AuthUserPayload,
    memberId: string,
    dto: InviteCaregiverDto,
  ): Promise<{ inviteId: string; token: string; caregiverEmail: string; expiresAt: string }> {
    await this.assertOwnerAccess(user.sub, memberId);
    const token = randomTokenHex(32);
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const caregiverEmail = dto.caregiverEmail.trim().toLowerCase();

    const invite = await this.inviteRepo.create({
      familyMemberId: memberId,
      ownerUserId: user.sub,
      caregiverEmail,
      tokenHash: sha256Hex(token),
      status: 'pending',
      expiresAt,
    });

    await this.auditService.log({
      eventType: 'caregiver_invited',
      actorId: user.sub,
      resourceType: 'caregiver_invite',
      resourceId: invite.id,
      metadata: { familyMemberId: memberId },
    });

    return {
      inviteId: invite.id,
      token,
      caregiverEmail,
      expiresAt: expiresAt.toISOString(),
    };
  }

  async listInvites(user: AuthUserPayload) {
    const sent = await this.inviteRepo.findAll({ where: { ownerUserId: user.sub } });
    const received = await this.inviteRepo.findAll({
      where: { caregiverEmail: user.email.toLowerCase() },
    });

    const mapInvite = (inv: CaregiverInviteModel, direction: 'sent' | 'received') => ({
      id: inv.id,
      familyMemberId: inv.familyMemberId,
      caregiverEmail: inv.caregiverEmail,
      status: inv.status,
      expiresAt: inv.expiresAt,
      direction,
    });

    return {
      sent: sent.map((i) => mapInvite(i, 'sent')),
      received: received.map((i) => mapInvite(i, 'received')),
    };
  }

  async acceptInvite(user: AuthUserPayload, dto: AcceptInviteDto) {
    const invite = await this.inviteRepo.findOne({
      where: { tokenHash: sha256Hex(dto.token.trim()) },
    });
    if (!invite) {
      throw new NotFoundException('Invite token not found');
    }
    if (invite.status !== 'pending') {
      throw new BadRequestException(`Invite is already ${invite.status}`);
    }
    if (invite.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Invite has expired');
    }
    if (invite.caregiverEmail.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('This invite was issued for a different email account');
    }

    await invite.update({
      status: 'accepted',
      caregiverUserId: user.sub,
    });

    await this.auditService.log({
      eventType: 'caregiver_accepted',
      actorId: user.sub,
      resourceType: 'caregiver_invite',
      resourceId: invite.id,
      metadata: { familyMemberId: invite.familyMemberId },
    });

    return {
      ok: true,
      familyMemberId: invite.familyMemberId,
      status: invite.status,
    };
  }

  async revokeInvite(user: AuthUserPayload, inviteId: string) {
    const invite = await this.inviteRepo.findByPk(inviteId);
    if (!invite) {
      throw new NotFoundException('Invite not found');
    }
    if (invite.ownerUserId !== user.sub) {
      throw new ForbiddenException('Only the owner can revoke this invite');
    }
    await invite.update({ status: 'revoked' });
    return { ok: true, id: invite.id, status: invite.status };
  }

  decryptMemberProfile(member: FamilyMemberModel): DecryptedMemberProfile {
    return this.encryptionService.decryptJson<DecryptedMemberProfile>(member.encryptedProfile);
  }

  private async toView(
    model: FamilyMemberModel,
    accessRole: 'owner' | 'caregiver',
  ): Promise<FamilyMemberView> {
    const profile = this.decryptMemberProfile(model);
    const [medicineCount, alerts] = await Promise.all([
      this.medicineRepo.count({ where: { familyMemberId: model.id, active: true } }),
      this.alertRepo.findAll({ where: { familyMemberId: model.id } }),
    ]);

    const alertCounts = { major: 0, moderate: 0, minor: 0 };
    for (const alert of alerts) {
      if (alert.severity === 'major') alertCounts.major += 1;
      else if (alert.severity === 'moderate') alertCounts.moderate += 1;
      else if (alert.severity === 'minor') alertCounts.minor += 1;
    }

    return {
      id: model.id,
      name: profile.name,
      relationship: profile.relationship,
      notes: profile.notes ?? '',
      accessRole,
      isDemoData: model.isDemoData,
      medicineCount,
      alertCounts,
    };
  }
}
