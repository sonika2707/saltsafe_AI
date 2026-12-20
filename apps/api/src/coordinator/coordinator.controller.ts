import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ConfirmAndCheckDto } from './coordinator.dto';
import { CoordinatorService } from './coordinator.service';

@Controller('coordinator')
@UseGuards(JwtAuthGuard)
export class CoordinatorController {
  constructor(private readonly coordinatorService: CoordinatorService) {}

  @Post(':memberId/confirm-and-check')
  confirmAndCheck(
    @CurrentUser() user: AuthUserPayload,
    @Param('memberId') memberId: string,
    @Body() dto: ConfirmAndCheckDto,
  ) {
    return this.coordinatorService.confirmCheckAndExplain(
      user,
      memberId,
      dto.confirmations,
      dto.lang ?? 'en',
    );
  }
}
