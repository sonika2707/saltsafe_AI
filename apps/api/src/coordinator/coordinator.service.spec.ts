import { AuthUserPayload } from '../auth/auth.types';
import { CoordinatorService } from './coordinator.service';

describe('CoordinatorService', () => {
  const user: AuthUserPayload = { sub: 'u1', email: 'u@example.com', role: 'user' };

  it('runs confirm -> check -> explain in order and returns combined result', async () => {
    const order: string[] = [];
    const scanMock = { scanText: jest.fn(), scanImage: jest.fn() };
    const medMock = {
      addMedicine: jest.fn(async () => {
        order.push('confirm');
        return { id: 'med1', brandName: 'Dolo 650' };
      }),
    };
    const checkMock = {
      runCheck: jest.fn(async () => {
        order.push('check');
        return { duplicates: [{ ingredient: 'Paracetamol' }], interactions: [], alerts: [] };
      }),
    };
    const explainMock = {
      explainMemberAlerts: jest.fn(async () => {
        order.push('explain');
        return { alerts: [{ id: 'a1' }], results: [{ alertId: 'a1', lang: 'ta' }] };
      }),
    };

    const coordinator = new CoordinatorService(
      scanMock as never,
      medMock as never,
      checkMock as never,
      explainMock as never,
    );

    const res = await coordinator.confirmCheckAndExplain(
      user,
      'm1',
      [{ brandId: 'b1' }],
      'ta',
    );

    expect(order).toEqual(['confirm', 'check', 'explain']);
    expect(res.lang).toBe('ta');
    expect(res.addedMedicines).toHaveLength(1);
    expect(res.duplicates).toHaveLength(1);
    expect(res.explanationResults).toHaveLength(1);
  });
});
