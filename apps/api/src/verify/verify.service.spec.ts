import { AuthUserPayload } from '../auth/auth.types';
import { VerifyService } from './verify.service';

describe('VerifyService', () => {
  const user: AuthUserPayload = { sub: 'u1', email: 'u@example.com', role: 'user' };
  const auditMock = { log: jest.fn().mockResolvedValue({}) };
  const batchRepoMock = {
    findOne: jest.fn(),
  };

  const svc = new VerifyService(batchRepoMock as never, auditMock as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns verified when QR matches simulated registry and printed label and is not expired', async () => {
    batchRepoMock.findOne.mockResolvedValue({
      brandName: 'Dolo 650',
      batchNo: 'DL2601A',
      mfgDate: '2026-01-15',
      expDate: '2028-12-31',
      uniqueProductId: 'SS-DOLO-2026-0001',
      isDemoData: true,
    });

    const res = await svc.verifyQr(
      user,
      JSON.stringify({
        unique_product_id: 'SS-DOLO-2026-0001',
        brand_name: 'Dolo 650',
        batch_no: 'DL2601A',
        mfg_date: '2026-01-15',
        exp_date: '2028-12-31',
      }),
      'Dolo 650 Tablets Batch DL2601A MFG 2026-01 EXP 12/2028',
      new Date('2026-12-01T00:00:00Z'),
    );

    expect(res.verdict).toBe('verified');
    expect(res.mismatchedFields).toEqual([]);
    expect(res.registryNote).toContain('Simulated manufacturer registry');
  });

  it('returns mismatch and lists mismatched fields when QR and label disagree', async () => {
    batchRepoMock.findOne.mockResolvedValue({
      brandName: 'Dolo 650',
      batchNo: 'DL2601A',
      mfgDate: '2026-01-15',
      expDate: '2028-12-31',
      uniqueProductId: 'SS-DOLO-2026-0001',
      isDemoData: true,
    });

    const res = await svc.verifyQr(
      user,
      'SS-DOLO-2026-0001|Dolo 650|DL2601A|2026-01-15|2028-12-31',
      'Dolo 650 Batch FAKE999 EXP 12/2028',
      new Date('2026-12-01T00:00:00Z'),
    );

    expect(res.verdict).toBe('mismatch');
    expect(res.mismatchedFields).toContain('batchNo (QR vs printed label)');
  });

  it('returns unknown when product ID is not in registry', async () => {
    batchRepoMock.findOne.mockResolvedValue(null);

    const res = await svc.verifyQr(
      user,
      'id=UNKNOWN-999&brand=FakeMed&batch=X1&exp=2028-01-01',
      'FakeMed Batch X1 EXP 2028-01-01',
    );

    expect(res.verdict).toBe('unknown');
    expect(res.registryRecord).toBeNull();
  });

  it('returns expired when batch matches but expiry date has passed', async () => {
    batchRepoMock.findOne.mockResolvedValue({
      brandName: 'Glycomet-GP 1',
      batchNo: 'GL2401E',
      mfgDate: '2024-01-01',
      expDate: '2025-06-30',
      uniqueProductId: 'SS-GLYC-2024-EXPIRED',
      isDemoData: true,
    });

    const res = await svc.verifyQr(
      user,
      'SS-GLYC-2024-EXPIRED|Glycomet-GP 1|GL2401E|2024-01-01|2025-06-30',
      'Glycomet-GP 1 Batch GL2401E EXP 06/2025',
      new Date('2026-12-01T00:00:00Z'),
    );

    expect(res.verdict).toBe('expired');
    expect(res.mismatchedFields).toEqual([]);
  });
});
