import { EncryptionService } from './encryption.service';
import { parseSaltsString } from './salts.parser';

describe('EncryptionService & SaltsParser', () => {
  it('encrypts and decrypts JSON with unique IVs per call', () => {
    const svc = new EncryptionService(
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    );
    const payload = { brandName: 'Dolo 650', prescriber: 'Dr. Sharma' };
    const c1 = svc.encryptJson(payload);
    const c2 = svc.encryptJson(payload);

    expect(c1).not.toEqual(c2);
    expect(c1.split(':')).toHaveLength(3);
    expect(svc.decryptJson<typeof payload>(c1)).toEqual(payload);
    expect(svc.decryptJson<typeof payload>(c2)).toEqual(payload);
  });

  it('parses multi-salt strings into structured ingredients and strengths', () => {
    const parsed = parseSaltsString('Ibuprofen 400mg; Paracetamol 325mg');
    expect(parsed).toEqual([
      { ingredient: 'Ibuprofen', strength: '400mg', numericValue: 400, unit: 'mg' },
      { ingredient: 'Paracetamol', strength: '325mg', numericValue: 325, unit: 'mg' },
    ]);
  });
});
