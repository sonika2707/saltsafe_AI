import { ConfigService } from '@nestjs/config';
import { GeminiService } from './gemini.service';

const mockGenerateContent = jest.fn();

jest.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: jest.fn().mockReturnValue({
      generateContent: mockGenerateContent,
    }),
  })),
}));

describe('GeminiService', () => {
  const config = {
    get: (key: string) => {
      if (key === 'GEMINI_API_KEY') return 'test-valid-looking-key-123456';
      if (key === 'GEMINI_MODEL') return 'gemini-2.0-flash';
      return undefined;
    },
  } as unknown as ConfigService;

  beforeEach(() => {
    mockGenerateContent.mockReset();
  });

  it('retries once on invalid JSON and succeeds on second attempt', async () => {
    mockGenerateContent
      .mockResolvedValueOnce({ response: { text: () => 'not valid json {' } })
      .mockResolvedValueOnce({
        response: {
          text: () =>
            JSON.stringify({
              medicines: [{ brand_text: 'Dolo 650', strength_text: '650mg', confidence: 0.95 }],
            }),
        },
      });

    const svc = new GeminiService(config);
    const res = await svc.extractMedicinesFromImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg');
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
    expect(res.medicines[0].brand_text).toBe('Dolo 650');
  });

  it('fails gracefully after retry when Gemini keeps returning invalid JSON', async () => {
    mockGenerateContent
      .mockResolvedValueOnce({ response: { text: () => 'bad json 1' } })
      .mockResolvedValueOnce({ response: { text: () => '{"wrong_shape": true}' } });

    const svc = new GeminiService(config);
    await expect(
      svc.extractMedicinesFromImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'),
    ).rejects.toThrow('AI extraction failed after retry');
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });
});
