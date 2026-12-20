import { PrivacyGuard } from './privacy.guard';

describe('PrivacyGuard', () => {
  const guard = new PrivacyGuard();

  it('masks names, emails, phone numbers, and IDs while preserving medicine strengths', () => {
    const input =
      'Patient: Ramesh Sharma, Phone: +91 9876543210, Email: ramesh@example.com, Aadhaar: 1234 5678 9012, Dolo 650mg and Crocin 500mg';
    const result = guard.mask(input, ['Amma Devi']);

    expect(result.wasMasked).toBe(true);
    expect(result.categories).toEqual(
      expect.arrayContaining(['name', 'phone', 'email', 'id_number']),
    );
    expect(result.maskedText).not.toContain('Ramesh Sharma');
    expect(result.maskedText).not.toContain('9876543210');
    expect(result.maskedText).not.toContain('ramesh@example.com');
    expect(result.maskedText).not.toContain('1234 5678 9012');
    expect(result.maskedText).toContain('Dolo 650mg');
    expect(result.maskedText).toContain('Crocin 500mg');
  });

  it('masks known family member names', () => {
    const result = guard.mask('Amma Devi takes Dolo 650', ['Amma Devi']);
    expect(result.wasMasked).toBe(true);
    expect(result.maskedText).toBe('[NAME] takes Dolo 650');
  });
});
