import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AuditService } from '../audit/audit.service';
import { AuthUserPayload } from '../auth/auth.types';
import { GenuineBatchModel } from '../database/models/genuine-batch.model';

export type VerifyVerdict = 'verified' | 'mismatch' | 'unknown' | 'expired';

export interface ParsedQrFields {
  uniqueProductId: string | null;
  brandName: string | null;
  batchNo: string | null;
  mfgDate: string | null;
  expDate: string | null;
}

export interface VerifyQrResult {
  verdict: VerifyVerdict;
  parsedQr: ParsedQrFields;
  mismatchedFields: string[];
  registryRecord: {
    brandName: string;
    batchNo: string;
    mfgDate: string;
    expDate: string;
    uniqueProductId: string;
  } | null;
  registryNote: string;
  isDemoData: boolean;
}

@Injectable()
export class VerifyService {
  constructor(
    @InjectModel(GenuineBatchModel)
    private readonly batchRepo: typeof GenuineBatchModel,
    private readonly auditService: AuditService,
  ) {}

  parseQrPayload(rawPayload: string): ParsedQrFields {
    const trimmed = rawPayload.trim();
    // 1. Try JSON payload
    if (trimmed.startsWith('{')) {
      try {
        const obj = JSON.parse(trimmed) as Record<string, unknown>;
        return {
          uniqueProductId: this.pickString(obj, [
            'unique_product_id',
            'uniqueProductId',
            'product_id',
            'id',
          ]),
          brandName: this.pickString(obj, ['brand_name', 'brandName', 'brand']),
          batchNo: this.pickString(obj, ['batch_no', 'batchNo', 'batch']),
          mfgDate: this.pickString(obj, ['mfg_date', 'mfgDate', 'mfg']),
          expDate: this.pickString(obj, ['exp_date', 'expDate', 'exp']),
        };
      } catch {
        // fall through to key-value/pipe parsing
      }
    }

    // 2. Try pipe-separated: ID|BRAND|BATCH|MFG|EXP
    if (trimmed.includes('|') && !trimmed.includes('=')) {
      const parts = trimmed.split('|').map((s) => s.trim());
      return {
        uniqueProductId: parts[0] || null,
        brandName: parts[1] || null,
        batchNo: parts[2] || null,
        mfgDate: parts[3] || null,
        expDate: parts[4] || null,
      };
    }

    // 3. Key=Value separated by &, ;, |, or newline
    const fields: Record<string, string> = {};
    const tokens = trimmed.split(/[&;\n|]+/);
    for (const token of tokens) {
      const idx = token.indexOf('=');
      if (idx <= 0) continue;
      const k = token.slice(0, idx).trim().toLowerCase();
      const v = decodeURIComponent(token.slice(idx + 1).trim());
      fields[k] = v;
    }

    return {
      uniqueProductId:
        fields['unique_product_id'] ??
        fields['uniqueproductid'] ??
        fields['product_id'] ??
        fields['id'] ??
        null,
      brandName: fields['brand_name'] ?? fields['brandname'] ?? fields['brand'] ?? null,
      batchNo: fields['batch_no'] ?? fields['batchno'] ?? fields['batch'] ?? null,
      mfgDate: fields['mfg_date'] ?? fields['mfgdate'] ?? fields['mfg'] ?? null,
      expDate: fields['exp_date'] ?? fields['expdate'] ?? fields['exp'] ?? null,
    };
  }

  async verifyQr(
    user: AuthUserPayload,
    qrPayload: string,
    labelText: string,
    now: Date = new Date(),
  ): Promise<VerifyQrResult> {
    const parsedQr = this.parseQrPayload(qrPayload);
    const registryNote = 'Simulated manufacturer registry (demo data)';

    if (!parsedQr.uniqueProductId) {
      await this.logVerify(user.sub, 'unknown', null);
      return {
        verdict: 'unknown',
        parsedQr,
        mismatchedFields: [],
        registryRecord: null,
        registryNote,
        isDemoData: true,
      };
    }

    const batch = await this.batchRepo.findOne({
      where: { uniqueProductId: parsedQr.uniqueProductId },
    });

    if (!batch) {
      await this.logVerify(user.sub, 'unknown', parsedQr.uniqueProductId);
      return {
        verdict: 'unknown',
        parsedQr,
        mismatchedFields: [],
        registryRecord: null,
        registryNote,
        isDemoData: true,
      };
    }

    const mismatchedFields: string[] = [];

    // Compare QR fields vs simulated registry
    if (
      parsedQr.brandName &&
      parsedQr.brandName.trim().toLowerCase() !== batch.brandName.trim().toLowerCase()
    ) {
      mismatchedFields.push('brandName (QR vs simulated registry)');
    }
    if (
      parsedQr.batchNo &&
      parsedQr.batchNo.trim().toLowerCase() !== batch.batchNo.trim().toLowerCase()
    ) {
      mismatchedFields.push('batchNo (QR vs simulated registry)');
    }
    if (parsedQr.mfgDate && parsedQr.mfgDate.trim() !== batch.mfgDate.trim()) {
      mismatchedFields.push('mfgDate (QR vs simulated registry)');
    }
    if (parsedQr.expDate && parsedQr.expDate.trim() !== batch.expDate.trim()) {
      mismatchedFields.push('expDate (QR vs simulated registry)');
    }

    // Compare QR/registry fields vs printed label text
    const labelNorm = labelText.toLowerCase();
    const expectedBrand = (parsedQr.brandName ?? batch.brandName).trim();
    const expectedBatch = (parsedQr.batchNo ?? batch.batchNo).trim();
    const expectedExp = (parsedQr.expDate ?? batch.expDate).trim();

    if (!labelNorm.includes(expectedBrand.toLowerCase())) {
      mismatchedFields.push('brandName (QR vs printed label)');
    }
    if (!labelNorm.includes(expectedBatch.toLowerCase())) {
      mismatchedFields.push('batchNo (QR vs printed label)');
    }
    if (!this.labelContainsDate(labelNorm, expectedExp)) {
      mismatchedFields.push('expDate (QR vs printed label)');
    }

    let verdict: VerifyVerdict = 'verified';
    if (mismatchedFields.length > 0) {
      verdict = 'mismatch';
    } else if (this.isExpired(batch.expDate, now)) {
      verdict = 'expired';
    }

    await this.logVerify(user.sub, verdict, batch.uniqueProductId);

    return {
      verdict,
      parsedQr,
      mismatchedFields,
      registryRecord: {
        brandName: batch.brandName,
        batchNo: batch.batchNo,
        mfgDate: batch.mfgDate,
        expDate: batch.expDate,
        uniqueProductId: batch.uniqueProductId,
      },
      registryNote,
      isDemoData: batch.isDemoData,
    };
  }

  private labelContainsDate(labelLower: string, isoDate: string): boolean {
    const clean = isoDate.trim().toLowerCase();
    if (labelLower.includes(clean)) return true;

    const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return false;
    const [, yyyy, mm] = match;
    const yy = yyyy.slice(2);
    // Support common Indian strip formats: YYYY-MM, MM/YYYY, MM/YY, MM-YYYY
    return (
      labelLower.includes(`${yyyy}-${mm}`) ||
      labelLower.includes(`${mm}/${yyyy}`) ||
      labelLower.includes(`${mm}/${yy}`) ||
      labelLower.includes(`${mm}-${yyyy}`)
    );
  }

  private isExpired(expDate: string, now: Date): boolean {
    const exp = new Date(`${expDate}T23:59:59Z`);
    if (Number.isNaN(exp.getTime())) return false;
    return exp.getTime() < now.getTime();
  }

  private pickString(obj: Record<string, unknown>, keys: string[]): string | null {
    for (const k of keys) {
      const v = obj[k];
      if (typeof v === 'string' && v.trim().length > 0) {
        return v.trim();
      }
    }
    return null;
  }

  private async logVerify(
    actorId: string,
    verdict: VerifyVerdict,
    productId: string | null,
  ): Promise<void> {
    await this.auditService.log({
      eventType: 'verify_qr',
      actorId,
      resourceType: 'genuine_batch',
      resourceId: productId,
      metadata: { verdict },
    });
  }
}
