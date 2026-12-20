import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { VerifyQrDto } from './verify.dto';
import { VerifyService } from './verify.service';

@Controller('verify')
@UseGuards(JwtAuthGuard)
export class VerifyController {
  constructor(private readonly verifyService: VerifyService) {}

  @Post('qr')
  verifyQr(@CurrentUser() user: AuthUserPayload, @Body() dto: VerifyQrDto) {
    return this.verifyService.verifyQr(user, dto.qrPayload, dto.labelText);
  }
}
