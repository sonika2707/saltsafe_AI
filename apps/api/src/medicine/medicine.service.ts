import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AuditService } from '../audit/audit.service';
import { AuthUserPayload } from '../auth/auth.types';
import { EncryptionService } from '../common/encryption.service';
import { parseSaltsString } from '../common/salts.parser';
import { BrandModel, ParsedSalt } from '../database/models/brand.model';
import { MemberMedicineModel } from '../database/models/member-medicine.model';
import { FamilyService } from '../family/family.service';
import { AddMedicineDto } from './medicine.dto';

export interface DecryptedMedicinePayload {
  brandId: string | null;
  brandName: string;
  dosageForm: string;
  salts: ParsedSalt[];
  prescriber: string;
  addedAt: string;
}

export interface MemberMedicineView extends DecryptedMedicinePayload {
  id: string;
  familyMemberId: string;
  isDemoData: boolean;
}

@Injectable()
export class MedicineService {
  constructor(
    @InjectModel(MemberMedicineModel)
    private readonly medicineRepo: typeof MemberMedicineModel,
    @InjectModel(BrandModel)
    private readonly brandRepo: typeof BrandModel,
    private readonly familyService: FamilyService,
    private readonly encryptionService: EncryptionService,
    private readonly auditService: AuditService,
  ) {}

  async listActiveMedicines(
    user: AuthUserPayload,
    memberId: string,
  ): Promise<MemberMedicineView[]> {
    await this.familyService.assertMemberAccess(user.sub, memberId);
    return this.getActiveMedicinesInternal(memberId);
  }

  async getActiveMedicinesInternal(memberId: string): Promise<MemberMedicineView[]> {
    const rows = await this.medicineRepo.findAll({
      where: { familyMemberId: memberId, active: true },
      order: [['createdAt', 'ASC']],
    });

    return rows.map((row) => {
      const payload = this.encryptionService.decryptJson<DecryptedMedicinePayload>(
        row.encryptedPayload,
      );
      return {
        id: row.id,
        familyMemberId: row.familyMemberId,
        isDemoData: row.isDemoData,
        ...payload,
      };
    });
  }

  async addMedicine(
    user: AuthUserPayload,
    memberId: string,
    dto: AddMedicineDto,
  ): Promise<MemberMedicineView> {
    await this.familyService.assertMemberAccess(user.sub, memberId);

    let payload: DecryptedMedicinePayload;
    let isDemoData = false;

    if (dto.brandId) {
      const brand = await this.brandRepo.findByPk(dto.brandId);
      if (!brand) {
        throw new NotFoundException('Confirmed brand not found');
      }
      isDemoData = brand.isDemoData;
      payload = {
        brandId: brand.id,
        brandName: brand.brandName,
        dosageForm: brand.dosageForm,
        salts: brand.saltsJson,
        prescriber: dto.prescriber?.trim() || 'Not specified',
        addedAt: new Date().toISOString(),
      };
    } else {
      if (!dto.brandName || !dto.saltsRaw) {
        throw new BadRequestException(
          'Either brandId or both brandName and saltsRaw are required',
        );
      }
      const salts = parseSaltsString(dto.saltsRaw);
      if (salts.length === 0) {
        throw new BadRequestException('At least one salt ingredient is required');
      }
      payload = {
        brandId: null,
        brandName: dto.brandName.trim(),
        dosageForm: dto.dosageForm?.trim() || 'Tablet',
        salts,
        prescriber: dto.prescriber?.trim() || 'Not specified',
        addedAt: new Date().toISOString(),
      };
    }

    const encryptedPayload = this.encryptionService.encryptJson(payload);
    const created = await this.medicineRepo.create({
      familyMemberId: memberId,
      encryptedPayload,
      active: true,
      isDemoData,
    });

    await this.auditService.log({
      eventType: 'medicine_added',
      actorId: user.sub,
      resourceType: 'member_medicine',
      resourceId: created.id,
      metadata: { familyMemberId: memberId, matchedBrandId: payload.brandId },
    });

    return {
      id: created.id,
      familyMemberId: created.familyMemberId,
      isDemoData: created.isDemoData,
      ...payload,
    };
  }

  async removeMedicine(
    user: AuthUserPayload,
    memberId: string,
    medicineId: string,
  ): Promise<{ ok: true; id: string }> {
    await this.familyService.assertMemberAccess(user.sub, memberId);
    const row = await this.medicineRepo.findOne({
      where: { id: medicineId, familyMemberId: memberId, active: true },
    });
    if (!row) {
      throw new NotFoundException('Active medicine not found for this family member');
    }

    await row.update({ active: false });

    await this.auditService.log({
      eventType: 'medicine_removed',
      actorId: user.sub,
      resourceType: 'member_medicine',
      resourceId: row.id,
      metadata: { familyMemberId: memberId },
    });

    return { ok: true, id: row.id };
  }
}
