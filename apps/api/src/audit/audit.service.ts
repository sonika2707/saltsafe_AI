import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { sha256Hex } from '../common/hash.util';
import { AuditLogModel } from '../database/models/audit-log.model';

export const GENESIS_HASH = '0'.repeat(64);

export function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = canonicalizeValue(obj[key]);
    }
    return sorted;
  }
  return value;
}

export function computeAuditHash(
  prevHash: string,
  payload: {
    seq: number;
    eventType: string;
    actorId: string | null;
    resourceType: string;
    resourceId: string | null;
    metadataJson: Record<string, unknown>;
  },
): string {
  const canonicalJson = JSON.stringify(canonicalizeValue(payload));
  return sha256Hex(`${prevHash}${canonicalJson}`);
}

@Injectable()
export class AuditService {
  constructor(
    @InjectModel(AuditLogModel)
    private readonly auditRepo: typeof AuditLogModel,
    private readonly sequelize: Sequelize,
  ) {}

  async log(input: {
    eventType: string;
    actorId?: string | null;
    resourceType: string;
    resourceId?: string | null;
    metadata?: Record<string, unknown>;
  }): Promise<AuditLogModel> {
    const actorId = input.actorId ?? null;
    const resourceId = input.resourceId ?? null;
    const metadataJson = (canonicalizeValue(input.metadata ?? {}) ?? {}) as Record<
      string,
      unknown
    >;

    return this.sequelize.transaction(async (transaction) => {
      await this.sequelize.query('SELECT pg_advisory_xact_lock(7258723);', { transaction });
      const last = await this.auditRepo.findOne({
        order: [['seq', 'DESC']],
        transaction,
      });

        const seq = last ? last.seq + 1 : 1;
        const prevHash = last ? last.hash : GENESIS_HASH;
        const hash = computeAuditHash(prevHash, {
          seq,
          eventType: input.eventType,
          actorId,
          resourceType: input.resourceType,
          resourceId,
          metadataJson,
        });

        return this.auditRepo.create(
          {
            seq,
            eventType: input.eventType,
            actorId,
            resourceType: input.resourceType,
            resourceId,
            metadataJson,
            prevHash,
            hash,
          },
          { transaction },
        );
      },
    );
  }

  async listRecent(limit = 50): Promise<AuditLogModel[]> {
    return this.auditRepo.findAll({
      order: [['seq', 'DESC']],
      limit: Math.min(Math.max(limit, 1), 200),
    });
  }

  async verifyChain(): Promise<{
    intact: boolean;
    totalRecords: number;
    lastHash: string;
    brokenAtSeq?: number;
    reason?: string;
  }> {
    const rows = await this.auditRepo.findAll({
      order: [['seq', 'ASC']],
    });

    let expectedPrevHash = GENESIS_HASH;
    let expectedSeq = 1;

    for (const row of rows) {
      if (row.seq !== expectedSeq) {
        return {
          intact: false,
          totalRecords: rows.length,
          lastHash: expectedPrevHash,
          brokenAtSeq: row.seq,
          reason: `Expected seq ${expectedSeq}, found ${row.seq}`,
        };
      }
      if (row.prevHash !== expectedPrevHash) {
        return {
          intact: false,
          totalRecords: rows.length,
          lastHash: expectedPrevHash,
          brokenAtSeq: row.seq,
          reason: `prev_hash mismatch at seq ${row.seq}`,
        };
      }
      const recomputed = computeAuditHash(row.prevHash, {
        seq: row.seq,
        eventType: row.eventType,
        actorId: row.actorId,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        metadataJson: row.metadataJson ?? {},
      });
      if (row.hash !== recomputed) {
        return {
          intact: false,
          totalRecords: rows.length,
          lastHash: expectedPrevHash,
          brokenAtSeq: row.seq,
          reason: `Hash mismatch at seq ${row.seq} (record modified)`,
        };
      }
      expectedPrevHash = row.hash;
      expectedSeq += 1;
    }

    return {
      intact: true,
      totalRecords: rows.length,
      lastHash: expectedPrevHash,
    };
  }
}
