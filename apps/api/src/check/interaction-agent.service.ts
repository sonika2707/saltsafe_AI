import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { InteractionModel } from '../database/models/interaction.model';
import { MemberMedicineView } from '../medicine/medicine.service';

export interface InteractionFinding {
  ingredientA: string;
  ingredientB: string;
  brandsA: string[];
  brandsB: string[];
  type: 'drug-drug' | 'herb-drug';
  severity: 'major' | 'moderate' | 'minor';
  summary: string;
  source: string;
}

@Injectable()
export class InteractionAgentService {
  constructor(
    @InjectModel(InteractionModel)
    private readonly interactionRepo: typeof InteractionModel,
  ) {}

  async findInteractions(medicines: MemberMedicineView[]): Promise<InteractionFinding[]> {
    if (medicines.length < 2) {
      return [];
    }

    const ingredientBrands = new Map<string, { displayName: string; brands: Set<string> }>();
    for (const med of medicines) {
      for (const salt of med.salts) {
        const norm = salt.ingredient.trim().toLowerCase();
        if (!norm) continue;
        let entry = ingredientBrands.get(norm);
        if (!entry) {
          entry = { displayName: salt.ingredient.trim(), brands: new Set() };
          ingredientBrands.set(norm, entry);
        }
        entry.brands.add(med.brandName);
      }
    }

    const keys = Array.from(ingredientBrands.keys());
    if (keys.length < 2) {
      return [];
    }

    const allInteractions = await this.interactionRepo.findAll();
    const lookup = new Map<string, InteractionModel>();
    for (const row of allInteractions) {
      const a = row.ingredientA.trim().toLowerCase();
      const b = row.ingredientB.trim().toLowerCase();
      lookup.set(`${a}::${b}`, row);
      lookup.set(`${b}::${a}`, row);
    }

    const findings: InteractionFinding[] = [];
    const seenPairs = new Set<string>();

    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const keyA = keys[i];
        const keyB = keys[j];
        const row = lookup.get(`${keyA}::${keyB}`);
        if (!row) continue;

        const pairId = [keyA, keyB].sort().join('::');
        if (seenPairs.has(pairId)) continue;
        seenPairs.add(pairId);

        const infoA = ingredientBrands.get(keyA)!;
        const infoB = ingredientBrands.get(keyB)!;

        // Ensure interaction comes from two medicines (or distinct salts in active list)
        findings.push({
          ingredientA: infoA.displayName,
          ingredientB: infoB.displayName,
          brandsA: Array.from(infoA.brands),
          brandsB: Array.from(infoB.brands),
          type: row.type,
          severity: row.severity,
          summary: row.summary,
          source: row.source,
        });
      }
    }

    return findings;
  }
}
