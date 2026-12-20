import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { AcceptInviteDto, CreateFamilyMemberDto, InviteCaregiverDto } from './family.dto';
import { FamilyService } from './family.service';

@Controller('family')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FamilyController {
  constructor(private readonly familyService: FamilyService) {}

  @Get('members')
  listMembers(@CurrentUser() user: AuthUserPayload) {
    return this.familyService.listMembers(user);
  }

  @Post('members')
  @Roles('user')
  createMember(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateFamilyMemberDto) {
    return this.familyService.createMember(user, dto);
  }

  @Get('members/:memberId')
  getMember(@CurrentUser() user: AuthUserPayload, @Param('memberId') memberId: string) {
    return this.familyService.getMember(user, memberId);
  }

  @Post('members/:memberId/invite')
  @Roles('user')
  inviteCaregiver(
    @CurrentUser() user: AuthUserPayload,
    @Param('memberId') memberId: string,
    @Body() dto: InviteCaregiverDto,
  ) {
    return this.familyService.inviteCaregiver(user, memberId, dto);
  }

  @Get('invites')
  listInvites(@CurrentUser() user: AuthUserPayload) {
    return this.familyService.listInvites(user);
  }

  @Post('invites/accept')
  acceptInvite(@CurrentUser() user: AuthUserPayload, @Body() dto: AcceptInviteDto) {
    return this.familyService.acceptInvite(user, dto);
  }

  @Post('invites/:inviteId/revoke')
  @Roles('user')
  revokeInvite(@CurrentUser() user: AuthUserPayload, @Param('inviteId') inviteId: string) {
    return this.familyService.revokeInvite(user, inviteId);
  }
}
