import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthUserPayload } from '../auth/auth.types';
import { ExtractedMedicineItem, GeminiService } from '../common/gemini.service';
import { sha256Hex } from '../common/hash.util';
import { PrivacyGuard } from '../common/privacy.guard';
import { ParsedSalt } from '../database/models/brand.model';
import { ScanRecordModel } from '../database/models/scan-record.model';
import { FamilyService } from '../family/family.service';

export interface BrandCandidate {
  id: string;
  brandName: string;
  dosageForm: string;
  manufacturer: string;
  saltsRaw: string;
  salts: ParsedSalt[];
  score: number;
  isDemoData: boolean;
}

export interface ScanItemResult {
  extracted: ExtractedMedicineItem;
  candidates: BrandCandidate[];
}

interface RawBrandMatchRow {
  id: string;
  brand_name: string;
  dosage_form: string;
  manufacturer: string;
  salts_raw: string;
  salts_json: ParsedSalt[];
  is_demo_data: boolean;
  score: number;
}

@Injectable()
export class ScanService {
  constructor(
    @InjectModel(ScanRecordModel)
    private readonly scanRepo: typeof ScanRecordModel,
    private readonly sequelize: Sequelize,
    private readonly geminiService: GeminiService,
    private readonly privacyGuard: PrivacyGuard,
    private readonly auditService: AuditService,
    private readonly familyService: FamilyService,
    private readonly authService: AuthService,
  ) {}

  static detectAllowedImageMime(buffer: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
    if (buffer.length < 12) return null;
    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return 'image/jpeg';
    }
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return 'image/png';
    }
    // WEBP: RIFF....WEBP
    if (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return 'image/webp';
    }
    return null;
  }

  async matchBrandCandidates(query: string, threshold = 0.35, limit = 3): Promise<BrandCandidate[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];

    const rows = await this.sequelize.query<RawBrandMatchRow>(
      `
      SELECT
        id,
        brand_name,
        dosage_form,
        manufacturer,
        salts_raw,
        salts_json,
        is_demo_data,
        similarity(LOWER(brand_name), LOWER(:query)) AS score
      FROM brands
      WHERE similarity(LOWER(brand_name), LOWER(:query)) >= :threshold
      ORDER BY score DESC, brand_name ASC
      LIMIT :limit
      `,
      {
        replacements: { query: trimmed, threshold, limit },
        type: QueryTypes.SELECT,
      },
    );

    return rows.map((row) => ({
      id: row.id,
      brandName: row.brand_name,
      dosageForm: row.dosage_form,
      manufacturer: row.manufacturer,
      saltsRaw: row.salts_raw,
      salts: row.salts_json,
      score: Number(Number(row.score).toFixed(4)),
      isDemoData: row.is_demo_data,
    }));
  }

  async searchBrandsForCorrection(query: string): Promise<BrandCandidate[]> {
    const trimmed = query.trim();
    if (!trimmed) return [];
    const rows = await this.sequelize.query<RawBrandMatchRow>(
      `
      SELECT
        id,
        brand_name,
        dosage_form,
        manufacturer,
        salts_raw,
        salts_json,
        is_demo_data,
        similarity(LOWER(brand_name), LOWER(:query)) AS score
      FROM brands
      WHERE similarity(LOWER(brand_name), LOWER(:query)) >= 0.2
         OR LOWER(brand_name) LIKE LOWER(:likePattern)
         OR LOWER(salts_raw) LIKE LOWER(:likePattern)
      ORDER BY score DESC, brand_name ASC
      LIMIT 8
      `,
      {
        replacements: {
          query: trimmed,
          likePattern: `%${trimmed}%`,
        },
        type: QueryTypes.SELECT,
      },
    );

    return rows.map((row) => ({
      id: row.id,
      brandName: row.brand_name,
      dosageForm: row.dosage_form,
      manufacturer: row.manufacturer,
      saltsRaw: row.salts_raw,
      salts: row.salts_json,
      score: Number(Number(row.score).toFixed(4)),
      isDemoData: row.is_demo_data,
    }));
  }

  async scanText(
    user: AuthUserPayload,
    text: string,
    familyMemberId?: string,
  ): Promise<{
    scanId: string;
    privacyMasked: boolean;
    maskedCategories: string[];
    items: ScanItemResult[];
  }> {
    const knownNames: string[] = [];
    const me = await this.authService.me(user.sub);
    if (me.displayName) knownNames.push(me.displayName);

    if (familyMemberId) {
      const member = await this.familyService.getMember(user, familyMemberId);
      knownNames.push(member.name);
    }

    const maskResult = this.privacyGuard.mask(text, knownNames);
    if (maskResult.wasMasked) {
      await this.auditService.log({
        eventType: 'privacy_masked',
        actorId: user.sub,
        resourceType: 'scan_text',
        resourceId: familyMemberId ?? null,
        metadata: { categories: maskResult.categories },
      });
    }

    const extracted = await this.geminiService.extractMedicinesFromText(maskResult.maskedText);

    const items: ScanItemResult[] = await Promise.all(
      extracted.medicines.map(async (item) => ({
        extracted: item,
        candidates: await this.matchBrandCandidates(item.brand_text, 0.35, 3),
      })),
    );

    const record = await this.scanRepo.create({
      userId: user.sub,
      familyMemberId: familyMemberId ?? null,
      scanType: 'text',
      imageSha256: null,
      extractedJson: extracted.medicines,
      privacyMasked: maskResult.wasMasked,
      isDemoData: false,
    });

    await this.auditService.log({
      eventType: 'scan',
      actorId: user.sub,
      resourceType: 'scan_record',
      resourceId: record.id,
      metadata: {
        scanType: 'text',
        itemCount: items.length,
        privacyMasked: maskResult.wasMasked,
      },
    });

    return {
      scanId: record.id,
      privacyMasked: maskResult.wasMasked,
      maskedCategories: maskResult.categories,
      items,
    };
  }

  async scanImage(
    user: AuthUserPayload,
    file: Express.Multer.File | undefined,
    familyMemberId?: string,
  ): Promise<{
    scanId: string;
    imageSha256: string;
    items: ScanItemResult[];
  }> {
    if (!file || !file.buffer) {
      throw new BadRequestException('Image file is required');
    }
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, and WEBP images are allowed');
    }
    const detectedMime = ScanService.detectAllowedImageMime(file.buffer);
    if (!detectedMime) {
      throw new BadRequestException('Invalid image file signature; only JPEG, PNG, and WEBP are allowed');
    }

    if (familyMemberId) {
      await this.familyService.assertMemberAccess(user.sub, familyMemberId);
    }

    // Store ONLY the SHA-256 hash; never write or persist the image bytes
    const imageSha256 = sha256Hex(file.buffer);
    const extracted = await this.geminiService.extractMedicinesFromImage(
      file.buffer,
      detectedMime,
    );

    const items: ScanItemResult[] = await Promise.all(
      extracted.medicines.map(async (item) => ({
        extracted: item,
        candidates: await this.matchBrandCandidates(item.brand_text, 0.35, 3),
      })),
    );

    const record = await this.scanRepo.create({
      userId: user.sub,
      familyMemberId: familyMemberId ?? null,
      scanType: 'image',
      imageSha256,
      extractedJson: extracted.medicines,
      privacyMasked: true,
      isDemoData: false,
    });

    await this.auditService.log({
      eventType: 'scan',
      actorId: user.sub,
      resourceType: 'scan_record',
      resourceId: record.id,
      metadata: {
        scanType: 'image',
        imageSha256,
        itemCount: items.length,
      },
    });

    return {
      scanId: record.id,
      imageSha256,
      items,
    };
  }
}
