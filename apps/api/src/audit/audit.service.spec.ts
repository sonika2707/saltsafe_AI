import { computeAuditHash, GENESIS_HASH } from './audit.service';

describe('Audit hash chain', () => {
  it('produces identical hash regardless of metadata key order', () => {
    const h1 = computeAuditHash(GENESIS_HASH, {
      seq: 1,
      eventType: 'login',
      actorId: 'u1',
      resourceType: 'user',
      resourceId: 'u1',
      metadataJson: { b: 2, a: 1 },
    });
    const h2 = computeAuditHash(GENESIS_HASH, {
      seq: 1,
      eventType: 'login',
      actorId: 'u1',
      resourceType: 'user',
      resourceId: 'u1',
      metadataJson: { a: 1, b: 2 },
    });
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it('changes hash if any field is altered', () => {
    const h1 = computeAuditHash(GENESIS_HASH, {
      seq: 1,
      eventType: 'login',
      actorId: 'u1',
      resourceType: 'user',
      resourceId: 'u1',
      metadataJson: { role: 'user' },
    });
    const h2 = computeAuditHash(GENESIS_HASH, {
      seq: 1,
      eventType: 'login',
      actorId: 'u1',
      resourceType: 'user',
      resourceId: 'u1',
      metadataJson: { role: 'caregiver' },
    });
    expect(h1).not.toBe(h2);
  });
});
