import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ExplainAlertsDto } from './explain.dto';
import { ExplainService } from './explain.service';

@Controller('explain')
@UseGuards(JwtAuthGuard)
export class ExplainController {
  constructor(private readonly explainService: ExplainService) {}

  @Post(':memberId')
  explainMemberAlerts(
    @CurrentUser() user: AuthUserPayload,
    @Param('memberId') memberId: string,
    @Body() dto: ExplainAlertsDto,
  ) {
    return this.explainService.explainMemberAlerts(user, memberId, dto.lang);
  }
}
