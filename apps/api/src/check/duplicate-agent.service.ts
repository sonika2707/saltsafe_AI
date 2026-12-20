import { Injectable } from '@nestjs/common';
import { MemberMedicineView } from '../medicine/medicine.service';

export interface DuplicateFinding {
  ingredient: string;
  brands: string[];
  totalListedStrength: string;
  severity: 'major' | 'moderate';
  summary: string;
}

@Injectable()
export class DuplicateAgentService {
  findDuplicates(medicines: MemberMedicineView[]): DuplicateFinding[] {
    if (medicines.length < 2) {
      return [];
    }

    const byIngredient = new Map<
      string,
      {
        displayName: string;
        entries: Array<{
          brandName: string;
          strength: string;
          numericValue: number | null;
          unit: string | null;
        }>;
      }
    >();

    for (const med of medicines) {
      // Deduplicate same ingredient listed twice within one medicine entry
      const seenInMed = new Set<string>();
      for (const salt of med.salts) {
        const norm = salt.ingredient.trim().toLowerCase();
        if (!norm || seenInMed.has(norm)) continue;
        seenInMed.add(norm);

        let group = byIngredient.get(norm);
        if (!group) {
          group = { displayName: salt.ingredient.trim(), entries: [] };
          byIngredient.set(norm, group);
        }
        group.entries.push({
          brandName: med.brandName,
          strength: salt.strength,
          numericValue: salt.numericValue,
          unit: salt.unit,
        });
      }
    }

    const findings: DuplicateFinding[] = [];
    for (const group of byIngredient.values()) {
      if (group.entries.length < 2) continue;

      const brands = group.entries.map((e) => e.brandName);
      const totalListedStrength = this.computeTotalStrength(group.entries);
      const severity: 'major' | 'moderate' = 'major';

      findings.push({
        ingredient: group.displayName,
        brands,
        totalListedStrength,
        severity,
        summary: `${group.displayName} appears in ${group.entries.length} active medicines (${brands.join(', ')}) with combined listed strength ${totalListedStrength}.`,
      });
    }

    return findings;
  }

  private computeTotalStrength(
    entries: Array<{ strength: string; numericValue: number | null; unit: string | null }>,
  ): string {
    const withNumbers = entries.filter(
      (e) => e.numericValue !== null && e.unit !== null && e.unit.length > 0,
    );
    if (withNumbers.length === entries.length && withNumbers.length > 0) {
      const units = new Set(withNumbers.map((e) => e.unit!.toLowerCase()));
      if (units.size === 1) {
        const unit = withNumbers[0].unit!;
        const sum = withNumbers.reduce((acc, e) => acc + (e.numericValue ?? 0), 0);
        const rounded = Number(sum.toFixed(2));
        return `${rounded}${unit}`;
      }
    }

    const labels = entries
      .map((e) => e.strength.trim())
      .filter((s) => s.length > 0);
    return labels.length > 0 ? labels.join(' + ') : 'Strength not listed';
  }
}
