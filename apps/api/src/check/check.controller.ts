import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CheckService } from './check.service';

@Controller('check')
@UseGuards(JwtAuthGuard)
export class CheckController {
  constructor(private readonly checkService: CheckService) {}

  @Post(':memberId')
  runCheck(@CurrentUser() user: AuthUserPayload, @Param('memberId') memberId: string) {
    return this.checkService.runCheck(user, memberId);
  }

  @Get(':memberId/alerts')
  getAlerts(@CurrentUser() user: AuthUserPayload, @Param('memberId') memberId: string) {
    return this.checkService.getAlertsForMember(user, memberId);
  }
}
