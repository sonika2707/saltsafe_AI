import { Injectable } from '@nestjs/common';

export interface MaskResult {
  maskedText: string;
  wasMasked: boolean;
  categories: string[];
}

@Injectable()
export class PrivacyGuard {
  mask(text: string, knownNames: string[] = []): MaskResult {
    let masked = text;
    const categories = new Set<string>();

    // 1. Mask emails
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
    if (emailRegex.test(masked)) {
      categories.add('email');
      masked = masked.replace(emailRegex, '[EMAIL]');
    }

    // 2. Mask Indian / international phone numbers
    const phoneRegex =
      /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b|\+\d{1,3}[\s-]?\d{6,12}\b/g;
    if (phoneRegex.test(masked)) {
      categories.add('phone');
      masked = masked.replace(phoneRegex, '[PHONE]');
    }

    // 3. Mask Aadhaar (12 digits with optional spaces/dashes), PAN, and long ID numbers
    const aadhaarRegex = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
    if (aadhaarRegex.test(masked)) {
      categories.add('id_number');
      masked = masked.replace(aadhaarRegex, '[ID]');
    }

    const panRegex = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
    if (panRegex.test(masked)) {
      categories.add('id_number');
      masked = masked.replace(panRegex, '[ID]');
    }

    const longIdRegex = /\b(?:MRN|UHID|PID|ABHA|ID)[:#\s-]*[A-Z0-9-]{5,20}\b/gi;
    if (longIdRegex.test(masked)) {
      categories.add('id_number');
      masked = masked.replace(longIdRegex, '[ID]');
    }

    // 4. Mask labeled person names (Patient:, Name:, Mr./Mrs./Ms./Shri/Smt)
    const labeledNameRegex =
      /\b(?:Patient(?:\s+Name)?|Name)\s*:\s*([A-Za-z]+(?:\s+[A-Za-z]+){0,2})/gi;
    if (labeledNameRegex.test(masked)) {
      categories.add('name');
      masked = masked.replace(labeledNameRegex, (full, namePart: string) =>
        full.replace(namePart, '[NAME]'),
      );
    }

    const honorificRegex = /\b(?:Mr|Mrs|Ms|Shri|Smt|Kumari)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?\b/g;
    if (honorificRegex.test(masked)) {
      categories.add('name');
      masked = masked.replace(honorificRegex, '[NAME]');
    }

    // 5. Mask explicit known names (e.g. user/family member name)
    for (const rawName of knownNames) {
      const clean = rawName.trim();
      if (clean.length < 2) continue;
      const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const nameRegex = new RegExp(`\\b${escaped}\\b`, 'gi');
      if (nameRegex.test(masked)) {
        categories.add('name');
        masked = masked.replace(nameRegex, '[NAME]');
      }
    }

    return {
      maskedText: masked,
      wasMasked: categories.size > 0,
      categories: Array.from(categories),
    };
  }
}
