import { GoogleGenerativeAI } from '@google/generative-ai';
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ExtractedMedicineItem {
  brand_text: string;
  strength_text: string | null;
  confidence: number;
}

export interface ExtractMedicinesResponse {
  medicines: ExtractedMedicineItem[];
}

export interface ExplainGeminiResponse {
  explanations: Array<{
    alertId: string;
    explanation: string;
  }>;
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);

  constructor(private readonly configService: ConfigService) {}

  get isConfigured(): boolean {
    const key = (this.configService.get<string>('GEMINI_API_KEY') ?? '').trim();
    return key.length > 10 && key !== 'your_gemini_api_key_here';
  }

  get modelName(): string {
    return (this.configService.get<string>('GEMINI_MODEL') ?? 'gemini-2.0-flash').trim();
  }

  async generateStrictJson<T>(
    parts: Array<string | { inlineData: { data: string; mimeType: string } }>,
    validator: (parsed: unknown) => parsed is T,
    maxRetries = 1,
  ): Promise<T> {
    if (!this.isConfigured) {
      throw new ServiceUnavailableException('Gemini API key is not configured');
    }

    const apiKey = this.configService.get<string>('GEMINI_API_KEY')!.trim();
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: this.modelName,
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
      },
    });

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const promptParts =
          attempt === 0
            ? parts
            : [
                ...parts,
                '\nCRITICAL: Your previous output was invalid JSON or did not match the required JSON schema. Return ONLY valid JSON matching the exact schema.',
              ];
        const result = await model.generateContent(promptParts);
        const rawText = result.response.text();
        const cleaned = rawText
          .replace(/^```json\s*/i, '')
          .replace(/^```\s*/i, '')
          .replace(/```\s*$/i, '')
          .trim();
        const parsed: unknown = JSON.parse(cleaned);
        if (validator(parsed)) {
          return parsed;
        }
        lastError = new Error('JSON did not satisfy schema validator');
      } catch (err) {
        lastError = err;
        this.logger.warn(
          `Gemini attempt ${attempt + 1} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    throw new ServiceUnavailableException(
      `AI extraction failed after retry: ${lastError instanceof Error ? lastError.message : 'invalid response'}`,
    );
  }

  static isValidExtractResponse(val: unknown): val is ExtractMedicinesResponse {
    if (!val || typeof val !== 'object') return false;
    const obj = val as Record<string, unknown>;
    if (!Array.isArray(obj.medicines)) return false;
    return obj.medicines.every((item) => {
      if (!item || typeof item !== 'object') return false;
      const m = item as Record<string, unknown>;
      const validBrand = typeof m.brand_text === 'string' && m.brand_text.trim().length > 0;
      const validStrength =
        m.strength_text === null || typeof m.strength_text === 'string';
      const validConf =
        typeof m.confidence === 'number' && m.confidence >= 0 && m.confidence <= 1;
      return validBrand && validStrength && validConf;
    });
  }

  async extractMedicinesFromImage(
    buffer: Buffer,
    mimeType: string,
  ): Promise<ExtractMedicinesResponse> {
    const prompt = [
      'Read the medicine names and strengths from this medicine strip or prescription image.',
      'Ignore all patient names, phone numbers, addresses, or IDs.',
      'Return ONLY strict JSON matching this exact schema:',
      '{ "medicines": [{ "brand_text": string, "strength_text": string | null, "confidence": number }] }',
      'Confidence must be between 0 and 1.',
    ].join('\n');

    return this.generateStrictJson<ExtractMedicinesResponse>(
      [
        prompt,
        {
          inlineData: {
            data: buffer.toString('base64'),
            mimeType,
          },
        },
      ],
      GeminiService.isValidExtractResponse,
      1,
    );
  }

  async extractMedicinesFromText(maskedText: string): Promise<ExtractMedicinesResponse> {
    if (!this.isConfigured) {
      return this.fallbackParseText(maskedText);
    }

    const prompt = [
      'Extract medicine brand names and optional strengths from the user input below.',
      'Return ONLY strict JSON matching this exact schema:',
      '{ "medicines": [{ "brand_text": string, "strength_text": string | null, "confidence": number }] }',
      'Confidence must be between 0 and 1.',
      `Input: ${maskedText}`,
    ].join('\n');

    try {
      return await this.generateStrictJson<ExtractMedicinesResponse>(
        [prompt],
        GeminiService.isValidExtractResponse,
        1,
      );
    } catch {
      // Graceful fallback when API call is unavailable or rate-limited
      return this.fallbackParseText(maskedText);
    }
  }

  fallbackParseText(maskedText: string): ExtractMedicinesResponse {
    const cleaned = maskedText
      .replace(/\[NAME\]|\[PHONE\]|\[EMAIL\]|\[ID\]/g, ' ')
      .trim();
    const parts = cleaned
      .split(/[\n,;]+|\band\b/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    const medicines: ExtractedMedicineItem[] = parts.map((segment) => {
      const strengthMatch = segment.match(/(\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu))/i);
      return {
        brand_text: segment,
        strength_text: strengthMatch ? strengthMatch[1].replace(/\s+/g, '') : null,
        confidence: 0.75,
      };
    });

    return { medicines };
  }
}
