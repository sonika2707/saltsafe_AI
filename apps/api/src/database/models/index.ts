import { AuditLogModel } from './audit-log.model';
import { BrandModel } from './brand.model';
import { CaregiverInviteModel } from './caregiver-invite.model';
import { FamilyMemberModel } from './family-member.model';
import { GenuineBatchModel } from './genuine-batch.model';
import { InteractionModel } from './interaction.model';
import { MemberMedicineModel } from './member-medicine.model';
import { SafetyAlertModel } from './safety-alert.model';
import { ScanRecordModel } from './scan-record.model';
import { ShareLinkModel } from './share-link.model';
import { UserModel } from './user.model';

export const ALL_MODELS = [
  UserModel,
  FamilyMemberModel,
  CaregiverInviteModel,
  BrandModel,
  InteractionModel,
  GenuineBatchModel,
  ScanRecordModel,
  MemberMedicineModel,
  SafetyAlertModel,
  ShareLinkModel,
  AuditLogModel,
];

export {
  AuditLogModel,
  BrandModel,
  CaregiverInviteModel,
  FamilyMemberModel,
  GenuineBatchModel,
  InteractionModel,
  MemberMedicineModel,
  SafetyAlertModel,
  ScanRecordModel,
  ShareLinkModel,
  UserModel,
};
