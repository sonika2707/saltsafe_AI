import { ParsedSalt } from '../database/models/brand.model';

const STRENGTH_REGEX = /^(.*?)\s+(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|iu|%|units?)$/i;

export function parseSaltsString(saltsRaw: string): ParsedSalt[] {
  return saltsRaw
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .map((part) => {
      const match = part.match(STRENGTH_REGEX);
      if (!match) {
        return {
          ingredient: part,
          strength: '',
          numericValue: null,
          unit: null,
        };
      }
      const ingredient = match[1].trim();
      const numericValue = Number(match[2]);
      const unit = match[3].toLowerCase();
      return {
        ingredient,
        strength: `${match[2]}${unit}`,
        numericValue: Number.isFinite(numericValue) ? numericValue : null,
        unit,
      };
    });
}
