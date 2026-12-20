import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuditService } from './audit.service';

@Controller('audit')
@UseGuards(JwtAuthGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  async list(@Query('limit') limit?: string) {
    const parsed = limit ? Number(limit) : 50;
    const rows = await this.auditService.listRecent(Number.isFinite(parsed) ? parsed : 50);
    return {
      entries: rows.map((r) => ({
        id: r.id,
        seq: r.seq,
        eventType: r.eventType,
        actorId: r.actorId,
        resourceType: r.resourceType,
        resourceId: r.resourceId,
        metadata: r.metadataJson,
        prevHash: r.prevHash,
        hash: r.hash,
        createdAt: r.getDataValue('createdAt') ?? r.getDataValue('created_at'),
      })),
    };
  }

  @Get('verify')
  async verify() {
    return this.auditService.verifyChain();
  }
}
