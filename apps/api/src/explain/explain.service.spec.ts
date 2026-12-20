import { SafetyAlertView } from '../check/check.service';
import { GeminiService } from '../common/gemini.service';
import { ExplainService } from './explain.service';

describe('ExplainService', () => {
  const sampleAlert: SafetyAlertView = {
    id: 'alert-1',
    familyMemberId: 'm1',
    alertType: 'duplicate',
    severity: 'major',
    isDemoData: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    title: 'Duplicate Ingredient: Paracetamol',
    ingredients: ['Paracetamol'],
    brands: ['Dolo 650', 'Combiflam'],
    totalStrength: '975mg',
    summary: 'Paracetamol appears in 2 active medicines (Dolo 650, Combiflam) with combined listed strength 975mg.',
    source: 'Deterministic SaltSafe Ingredient Duplication Check',
    explanations: {},
  };

  const emptyRepo = {
    findAll: jest.fn().mockResolvedValue([]),
  };
  const checkServiceMock = {};
  const familyServiceMock = {};

  it('accepts valid Gemini explanation when only finding ingredients are mentioned', async () => {
    const geminiMock = {
      isConfigured: true,
      generateStrictJson: jest.fn().mockResolvedValue({
        explanation:
          'Dolo 650 and Combiflam both contain Paracetamol, which adds up to 975mg across both medicines. Please confirm with your doctor or pharmacist.',
      }),
    } as unknown as GeminiService;

    const svc = new ExplainService(
      emptyRepo as never,
      emptyRepo as never,
      geminiMock,
      checkServiceMock as never,
      familyServiceMock as never,
    );

    const result = await svc.explainSingleAlert(sampleAlert, 'en');
    expect(result.usedFallback).toBe(false);
    expect(result.explanation).toContain('Paracetamol');
    expect(result.explanation.endsWith('Please confirm with your doctor or pharmacist.')).toBe(true);
  });

  it('falls back to fixed template when Gemini mentions an ingredient not in the finding', async () => {
    const geminiMock = {
      isConfigured: true,
      generateStrictJson: jest.fn().mockResolvedValue({
        explanation:
          'Paracetamol can interact with Warfarin and raise bleeding risk. Please confirm with your doctor or pharmacist.',
      }),
    } as unknown as GeminiService;

    const svc = new ExplainService(
      emptyRepo as never,
      emptyRepo as never,
      geminiMock,
      checkServiceMock as never,
      familyServiceMock as never,
    );

    const result = await svc.explainSingleAlert(sampleAlert, 'en');
    expect(result.usedFallback).toBe(true);
    expect(result.explanation).not.toContain('Warfarin');
    expect(result.explanation.endsWith('Please confirm with your doctor or pharmacist.')).toBe(true);
  });

  it('falls back to fixed template when Gemini gives stop/start dosing advice', async () => {
    const geminiMock = {
      isConfigured: true,
      generateStrictJson: jest.fn().mockResolvedValue({
        explanation:
          'You should stop taking Combiflam right away because of Paracetamol. Please confirm with your doctor or pharmacist.',
      }),
    } as unknown as GeminiService;

    const svc = new ExplainService(
      emptyRepo as never,
      emptyRepo as never,
      geminiMock,
      checkServiceMock as never,
      familyServiceMock as never,
    );

    const result = await svc.explainSingleAlert(sampleAlert, 'en');
    expect(result.usedFallback).toBe(true);
    expect(result.explanation).not.toContain('stop taking');
  });

  it('falls back to Tamil and Hindi templates when Gemini fails or is unconfigured', async () => {
    const geminiMock = {
      isConfigured: true,
      generateStrictJson: jest.fn().mockRejectedValue(new Error('Invalid JSON')),
    } as unknown as GeminiService;

    const svc = new ExplainService(
      emptyRepo as never,
      emptyRepo as never,
      geminiMock,
      checkServiceMock as never,
      familyServiceMock as never,
    );

    const ta = await svc.explainSingleAlert(sampleAlert, 'ta');
    expect(ta.usedFallback).toBe(true);
    expect(ta.explanation).toContain('Paracetamol');
    expect(ta.explanation.endsWith('Please confirm with your doctor or pharmacist.')).toBe(true);

    const hi = await svc.explainSingleAlert(sampleAlert, 'hi');
    expect(hi.usedFallback).toBe(true);
    expect(hi.explanation).toContain('Paracetamol');
    expect(hi.explanation.endsWith('Please confirm with your doctor or pharmacist.')).toBe(true);
  });
});
