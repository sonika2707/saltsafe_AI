import { MemberMedicineView } from '../medicine/medicine.service';
import { DuplicateAgentService } from './duplicate-agent.service';
import { InteractionAgentService } from './interaction-agent.service';

function makeMed(
  id: string,
  brandName: string,
  salts: Array<{ ingredient: string; strength: string; numericValue: number | null; unit: string | null }>,
): MemberMedicineView {
  return {
    id,
    familyMemberId: 'm1',
    brandId: id,
    brandName,
    dosageForm: 'Tablet',
    salts,
    prescriber: 'Dr. Test',
    addedAt: '2026-01-01T00:00:00.000Z',
    isDemoData: true,
  };
}

describe('DuplicateAgentService & InteractionAgentService', () => {
  const duplicateAgent = new DuplicateAgentService();
  const interactionRepoMock = {
    findAll: jest.fn().mockResolvedValue([
      {
        ingredientA: 'Aspirin',
        ingredientB: 'Ibuprofen',
        type: 'drug-drug',
        severity: 'moderate',
        summary: 'Ibuprofen can reduce aspirin heart-protective effect and raise bleeding risk.',
        source: 'FDA Drug Safety Communication / DailyMed',
      },
    ]),
  };
  const interactionAgent = new InteractionAgentService(interactionRepoMock as never);

  it('returns empty findings when there are no medicines', async () => {
    expect(duplicateAgent.findDuplicates([])).toEqual([]);
    await expect(interactionAgent.findInteractions([])).resolves.toEqual([]);
  });

  it('returns empty findings when there is only one medicine', async () => {
    const one = [
      makeMed('1', 'Dolo 650', [
        { ingredient: 'Paracetamol', strength: '650mg', numericValue: 650, unit: 'mg' },
      ]),
    ];
    expect(duplicateAgent.findDuplicates(one)).toEqual([]);
    await expect(interactionAgent.findInteractions(one)).resolves.toEqual([]);
  });

  it('flags duplicate paracetamol across two brands with combined strength', () => {
    const meds = [
      makeMed('1', 'Dolo 650', [
        { ingredient: 'Paracetamol', strength: '650mg', numericValue: 650, unit: 'mg' },
      ]),
      makeMed('2', 'Combiflam', [
        { ingredient: 'Ibuprofen', strength: '400mg', numericValue: 400, unit: 'mg' },
        { ingredient: 'Paracetamol', strength: '325mg', numericValue: 325, unit: 'mg' },
      ]),
    ];

    const dups = duplicateAgent.findDuplicates(meds);
    expect(dups).toHaveLength(1);
    expect(dups[0].ingredient).toBe('Paracetamol');
    expect(dups[0].brands).toEqual(['Dolo 650', 'Combiflam']);
    expect(dups[0].totalListedStrength).toBe('975mg');
  });

  it('flags known interaction with severity and source', async () => {
    const meds = [
      makeMed('2', 'Combiflam', [
        { ingredient: 'Ibuprofen', strength: '400mg', numericValue: 400, unit: 'mg' },
        { ingredient: 'Paracetamol', strength: '325mg', numericValue: 325, unit: 'mg' },
      ]),
      makeMed('3', 'Ecosprin 75', [
        { ingredient: 'Aspirin', strength: '75mg', numericValue: 75, unit: 'mg' },
      ]),
    ];

    const interactions = await interactionAgent.findInteractions(meds);
    expect(interactions).toHaveLength(1);
    expect(interactions[0].severity).toBe('moderate');
    expect(interactions[0].source).toContain('FDA');
  });

  it('returns no findings for unknown ingredients', async () => {
    const meds = [
      makeMed('10', 'BrandX', [
        { ingredient: 'UnknownSaltAlpha', strength: '100mg', numericValue: 100, unit: 'mg' },
      ]),
      makeMed('11', 'BrandY', [
        { ingredient: 'UnknownSaltBeta', strength: '50mg', numericValue: 50, unit: 'mg' },
      ]),
    ];

    expect(duplicateAgent.findDuplicates(meds)).toEqual([]);
    await expect(interactionAgent.findInteractions(meds)).resolves.toEqual([]);
  });
});
