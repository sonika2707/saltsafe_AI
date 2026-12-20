import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AuditService } from '../audit/audit.service';
import { AuthUserPayload } from '../auth/auth.types';
import { EncryptionService } from '../common/encryption.service';
import { SafetyAlertModel } from '../database/models/safety-alert.model';
import { FamilyService } from '../family/family.service';
import { MedicineService } from '../medicine/medicine.service';
import { DuplicateAgentService, DuplicateFinding } from './duplicate-agent.service';
import { InteractionAgentService, InteractionFinding } from './interaction-agent.service';

export interface StoredAlertDetails {
  title: string;
  ingredients: string[];
  brands: string[];
  totalStrength?: string;
  interactionType?: 'drug-drug' | 'herb-drug';
  summary: string;
  source: string;
  explanations?: Record<string, string>;
}

export interface SafetyAlertView {
  id: string;
  familyMemberId: string;
  alertType: 'duplicate' | 'interaction';
  severity: 'major' | 'moderate' | 'minor';
  isDemoData: boolean;
  createdAt: string;
  title: string;
  ingredients: string[];
  brands: string[];
  totalStrength?: string;
  interactionType?: 'drug-drug' | 'herb-drug';
  summary: string;
  source: string;
  explanations: Record<string, string>;
}

@Injectable()
export class CheckService {
  constructor(
    @InjectModel(SafetyAlertModel)
    private readonly alertRepo: typeof SafetyAlertModel,
    private readonly familyService: FamilyService,
    private readonly medicineService: MedicineService,
    private readonly duplicateAgent: DuplicateAgentService,
    private readonly interactionAgent: InteractionAgentService,
    private readonly encryptionService: EncryptionService,
    private readonly auditService: AuditService,
  ) {}

  async runCheck(
    user: AuthUserPayload,
    memberId: string,
  ): Promise<{
    familyMemberId: string;
    checkedMedicineCount: number;
    duplicates: DuplicateFinding[];
    interactions: InteractionFinding[];
    alerts: SafetyAlertView[];
  }> {
    await this.familyService.assertMemberAccess(user.sub, memberId);
    const medicines = await this.medicineService.getActiveMedicinesInternal(memberId);

    const duplicates = this.duplicateAgent.findDuplicates(medicines);
    const interactions = await this.interactionAgent.findInteractions(medicines);

    await this.alertRepo.destroy({ where: { familyMemberId: memberId } });

    const createdModels: SafetyAlertModel[] = [];

    for (const dup of duplicates) {
      const details: StoredAlertDetails = {
        title: `Duplicate Ingredient: ${dup.ingredient}`,
        ingredients: [dup.ingredient],
        brands: dup.brands,
        totalStrength: dup.totalListedStrength,
        summary: dup.summary,
        source: 'Deterministic SaltSafe Ingredient Duplication Check',
        explanations: {},
      };
      const row = await this.alertRepo.create({
        familyMemberId: memberId,
        alertType: 'duplicate',
        severity: dup.severity,
        encryptedDetails: this.encryptionService.encryptJson(details),
        isDemoData: medicines.some((m) => m.isDemoData),
      });
      createdModels.push(row);
    }

    for (const inter of interactions) {
      const details: StoredAlertDetails = {
        title: `${inter.type === 'herb-drug' ? 'Herb–Drug' : 'Drug–Drug'} Interaction: ${inter.ingredientA} + ${inter.ingredientB}`,
        ingredients: [inter.ingredientA, inter.ingredientB],
        brands: Array.from(new Set([...inter.brandsA, ...inter.brandsB])),
        interactionType: inter.type,
        summary: inter.summary,
        source: inter.source,
        explanations: {},
      };
      const row = await this.alertRepo.create({
        familyMemberId: memberId,
        alertType: 'interaction',
        severity: inter.severity,
        encryptedDetails: this.encryptionService.encryptJson(details),
        isDemoData: true,
      });
      createdModels.push(row);
    }

    await this.auditService.log({
      eventType: 'check_run',
      actorId: user.sub,
      resourceType: 'family_member',
      resourceId: memberId,
      metadata: {
        checkedMedicineCount: medicines.length,
        duplicateCount: duplicates.length,
        interactionCount: interactions.length,
      },
    });

    return {
      familyMemberId: memberId,
      checkedMedicineCount: medicines.length,
      duplicates,
      interactions,
      alerts: createdModels.map((m) => this.toAlertView(m)),
    };
  }

  async getAlertsForMember(user: AuthUserPayload, memberId: string): Promise<SafetyAlertView[]> {
    await this.familyService.assertMemberAccess(user.sub, memberId);
    return this.getAlertsInternal(memberId);
  }

  async getAlertsInternal(memberId: string): Promise<SafetyAlertView[]> {
    const rows = await this.alertRepo.findAll({
      where: { familyMemberId: memberId },
      order: [['createdAt', 'DESC']],
    });
    return rows.map((r) => this.toAlertView(r));
  }

  async saveExplanation(alertId: string, lang: string, explanationText: string): Promise<void> {
    const row = await this.alertRepo.findByPk(alertId);
    if (!row) return;
    const details = this.encryptionService.decryptJson<StoredAlertDetails>(row.encryptedDetails);
    details.explanations = { ...(details.explanations ?? {}), [lang]: explanationText };
    await row.update({
      encryptedDetails: this.encryptionService.encryptJson(details),
    });
  }

  private toAlertView(row: SafetyAlertModel): SafetyAlertView {
    const details = this.encryptionService.decryptJson<StoredAlertDetails>(row.encryptedDetails);
    return {
      id: row.id,
      familyMemberId: row.familyMemberId,
      alertType: row.alertType,
      severity: row.severity,
      isDemoData: row.isDemoData,
      createdAt: String(row.getDataValue('createdAt') ?? new Date().toISOString()),
      title: details.title,
      ingredients: details.ingredients,
      brands: details.brands,
      totalStrength: details.totalStrength,
      interactionType: details.interactionType,
      summary: details.summary,
      source: details.source,
      explanations: details.explanations ?? {},
    };
  }
}
