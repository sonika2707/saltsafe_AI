import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AuthUserPayload } from '../auth/auth.types';
import { CheckService, SafetyAlertView } from '../check/check.service';
import { GeminiService } from '../common/gemini.service';
import { BrandModel } from '../database/models/brand.model';
import { InteractionModel } from '../database/models/interaction.model';
import { FamilyService } from '../family/family.service';

export type SupportedLang = 'en' | 'ta' | 'hi';

export interface ExplainedAlertResult {
  alertId: string;
  lang: SupportedLang;
  explanation: string;
  usedFallback: boolean;
}

const CONFIRM_LINE = 'Please confirm with your doctor or pharmacist.';

const BASE_KNOWN_INGREDIENTS = [
  'paracetamol',
  'acetaminophen',
  'ibuprofen',
  'aspirin',
  'warfarin',
  'metformin',
  'glimepiride',
  'ciprofloxacin',
  'amoxycillin',
  'amoxicillin',
  'clavulanic acid',
  'azithromycin',
  'atorvastatin',
  'rosuvastatin',
  'simvastatin',
  'amlodipine',
  'telmisartan',
  'hydrochlorothiazide',
  'levothyroxine',
  'omeprazole',
  'pantoprazole',
  'domperidone',
  'diclofenac',
  'aceclofenac',
  'nimesulide',
  'cetirizine',
  'levocetirizine',
  'fexofenadine',
  'montelukast',
  'sitagliptin',
  'ashwagandha',
  'turmeric',
  'curcumin',
  'garlic',
  'giloy',
  'amla',
  'calcium carbonate',
  'aluminium hydroxide',
  'magnesium hydroxide',
  'simethicone',
  'clopidogrel',
  'insulin',
];

const DOSING_ADVICE_REGEX =
  /\b(stop taking|start taking|discontinue|stop using|increase your dose|decrease your dose|double your dose|take \d+\s*(?:tablet|pill|capsule)|every \d+\s*hours)\b/i;

@Injectable()
export class ExplainService {
  private readonly logger = new Logger(ExplainService.name);

  constructor(
    @InjectModel(BrandModel)
    private readonly brandRepo: typeof BrandModel,
    @InjectModel(InteractionModel)
    private readonly interactionRepo: typeof InteractionModel,
    private readonly geminiService: GeminiService,
    private readonly checkService: CheckService,
    private readonly familyService: FamilyService,
  ) {}

  async explainMemberAlerts(
    user: AuthUserPayload,
    memberId: string,
    lang: SupportedLang,
  ): Promise<{
    familyMemberId: string;
    lang: SupportedLang;
    results: ExplainedAlertResult[];
    alerts: SafetyAlertView[];
  }> {
    await this.familyService.assertMemberAccess(user.sub, memberId);
    const alerts = await this.checkService.getAlertsInternal(memberId);
    const knownVocabulary = await this.loadKnownIngredientsVocabulary();

    const results: ExplainedAlertResult[] = [];
    for (const alert of alerts) {
      const explained = await this.explainSingleAlert(alert, lang, knownVocabulary);
      await this.checkService.saveExplanation(alert.id, lang, explained.explanation);
      results.push(explained);
    }

    const updatedAlerts = await this.checkService.getAlertsInternal(memberId);
    return {
      familyMemberId: memberId,
      lang,
      results,
      alerts: updatedAlerts,
    };
  }

  async explainSingleAlert(
    alert: SafetyAlertView,
    lang: SupportedLang,
    knownVocabulary: string[] = BASE_KNOWN_INGREDIENTS,
  ): Promise<ExplainedAlertResult> {
    const fallback = this.buildFallbackTemplate(alert, lang);

    if (!this.geminiService.isConfigured) {
      return {
        alertId: alert.id,
        lang,
        explanation: fallback,
        usedFallback: true,
      };
    }

    const langName = lang === 'ta' ? 'Tamil' : lang === 'hi' ? 'Hindi' : 'simple Indian English';
    const prompt = [
      `Write a short, warm, plain-language explanation in ${langName} for a family caregiver about the medicine safety finding below.`,
      'STRICT SAFETY RULES:',
      '1. Use ONLY the facts and ingredients provided below. Do NOT add any new interactions or new ingredient names.',
      '2. Do NOT tell the user to start, stop, or change any dose.',
      `3. End the explanation with the exact sentence: "${CONFIRM_LINE}"`,
      '4. Return ONLY strict JSON: { "explanation": string }',
      `Finding type: ${alert.alertType}`,
      `Severity: ${alert.severity}`,
      `Ingredients: ${alert.ingredients.join(', ')}`,
      `Brands: ${alert.brands.join(', ')}`,
      alert.totalStrength ? `Combined listed strength: ${alert.totalStrength}` : '',
      `Summary: ${alert.summary}`,
      `Reference source: ${alert.source}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const parsed = await this.geminiService.generateStrictJson<{ explanation: string }>(
        [prompt],
        (val): val is { explanation: string } =>
          Boolean(
            val &&
              typeof val === 'object' &&
              typeof (val as Record<string, unknown>).explanation === 'string' &&
              (val as Record<string, unknown>).explanation !== '',
          ),
        1,
      );

      if (!this.validateExplanation(parsed.explanation, alert, knownVocabulary)) {
        this.logger.warn(
          `Explain output rejected by safety validator for alert ${alert.id}; using fallback template.`,
        );
        return {
          alertId: alert.id,
          lang,
          explanation: fallback,
          usedFallback: true,
        };
      }

      const normalized = parsed.explanation.trim().endsWith(CONFIRM_LINE)
        ? parsed.explanation.trim()
        : `${parsed.explanation.trim()} ${CONFIRM_LINE}`;

      return {
        alertId: alert.id,
        lang,
        explanation: normalized,
        usedFallback: false,
      };
    } catch {
      return {
        alertId: alert.id,
        lang,
        explanation: fallback,
        usedFallback: true,
      };
    }
  }

  validateExplanation(
    text: string,
    alert: SafetyAlertView,
    knownVocabulary: string[] = BASE_KNOWN_INGREDIENTS,
  ): boolean {
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > 1000) return false;

    if (DOSING_ADVICE_REGEX.test(trimmed)) {
      return false;
    }

    const lower = trimmed.toLowerCase();
    const allowedIngredients = new Set(
      alert.ingredients.map((i) => i.trim().toLowerCase()).filter(Boolean),
    );

    // Every known drug/herb ingredient mentioned in output must exist in the finding's ingredients
    for (const known of knownVocabulary) {
      if (allowedIngredients.has(known)) continue;
      // Check if any allowed ingredient contains this token (e.g. "calcium carbonate" vs "calcium")
      const partOfAllowed = Array.from(allowedIngredients).some(
        (a) => a.includes(known) || known.includes(a),
      );
      if (partOfAllowed) continue;

      const escaped = known.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(lower)) {
        return false;
      }
    }

    return true;
  }

  buildFallbackTemplate(alert: SafetyAlertView, lang: SupportedLang): string {
    const brands = alert.brands.join(', ');
    const ingredients = alert.ingredients.join(' + ');

    if (alert.alertType === 'duplicate') {
      if (lang === 'ta') {
        return `கவனம்: ${brands} ஆகிய மருந்துகளில் ஒரே மூலப்பொருள் (${ingredients}) உள்ளது${alert.totalStrength ? ` (மொத்த அளவு: ${alert.totalStrength})` : ''}. உங்கள் மருத்துவர் அல்லது மருந்தாளரிடம் சரிபார்க்கவும். ${CONFIRM_LINE}`;
      }
      if (lang === 'hi') {
        return `सावधानी: ${brands} में एक ही सक्रिय तत्व (${ingredients}) मौजूद है${alert.totalStrength ? ` (कुल मात्रा: ${alert.totalStrength})` : ''}। कृपया अपने डॉक्टर या फार्मासिस्ट से पुष्टि करें। ${CONFIRM_LINE}`;
      }
      return `Notice: ${brands} both contain the same active ingredient (${ingredients})${alert.totalStrength ? ` with a combined listed strength of ${alert.totalStrength}` : ''}. ${CONFIRM_LINE}`;
    }

    if (lang === 'ta') {
      return `கவனம் (${alert.severity}): ${brands} மருந்துகளில் உள்ள ${ingredients} ஒன்றோடொன்று எதிர்வினை புரியலாம். உங்கள் மருத்துவர் அல்லது மருந்தாளரிடம் சரிபார்க்கவும். ${CONFIRM_LINE}`;
    }
    if (lang === 'hi') {
      return `सावधानी (${alert.severity}): ${brands} में मौजूद ${ingredients} आपस में प्रभाव डाल सकते हैं। कृपया अपने डॉक्टर या फार्मासिस्ट से पुष्टि करें। ${CONFIRM_LINE}`;
    }
    return `Notice (${alert.severity}): ${ingredients} across ${brands} have a documented interaction. ${alert.summary} ${CONFIRM_LINE}`;
  }

  private async loadKnownIngredientsVocabulary(): Promise<string[]> {
    const set = new Set<string>(BASE_KNOWN_INGREDIENTS);
    try {
      const [brands, interactions] = await Promise.all([
        this.brandRepo.findAll({ attributes: ['saltsJson'] }),
        this.interactionRepo.findAll({ attributes: ['ingredientA', 'ingredientB'] }),
      ]);
      for (const b of brands) {
        for (const s of b.saltsJson ?? []) {
          const clean = s.ingredient.trim().toLowerCase();
          if (clean.length >= 3) set.add(clean);
        }
      }
      for (const inter of interactions) {
        if (inter.ingredientA) set.add(inter.ingredientA.trim().toLowerCase());
        if (inter.ingredientB) set.add(inter.ingredientB.trim().toLowerCase());
      }
    } catch {
      // use base vocabulary if DB lookup fails in unit test context
    }
    return Array.from(set);
  }
}
