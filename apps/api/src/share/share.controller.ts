import { Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ShareService } from './share.service';

@Controller()
export class ShareController {
  constructor(private readonly shareService: ShareService) {}

  @Post('share/:memberId')
  @UseGuards(JwtAuthGuard)
  createShare(@CurrentUser() user: AuthUserPayload, @Param('memberId') memberId: string) {
    return this.shareService.createShare(user, memberId);
  }

  @Get('share/:memberId/links')
  @UseGuards(JwtAuthGuard)
  listShares(@CurrentUser() user: AuthUserPayload, @Param('memberId') memberId: string) {
    return this.shareService.listShares(user, memberId);
  }

  @Post('share/:shareId/revoke')
  @UseGuards(JwtAuthGuard)
  revokeSharePost(@CurrentUser() user: AuthUserPayload, @Param('shareId') shareId: string) {
    return this.shareService.revokeShare(user, shareId);
  }

  @Delete('share/:shareId')
  @UseGuards(JwtAuthGuard)
  revokeShareDelete(@CurrentUser() user: AuthUserPayload, @Param('shareId') shareId: string) {
    return this.shareService.revokeShare(user, shareId);
  }

  @Get('shared/:token')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  getSharedView(@Param('token') token: string) {
    return this.shareService.getSharedView(token);
  }
}
