import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ScanImageBodyDto, ScanTextDto } from './scan.dto';
import { ScanService } from './scan.service';

@Controller('scan')
@UseGuards(JwtAuthGuard)
export class ScanController {
  constructor(private readonly scanService: ScanService) {}

  @Post('text')
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  scanText(@CurrentUser() user: AuthUserPayload, @Body() dto: ScanTextDto) {
    return this.scanService.scanText(user, dto.text, dto.familyMemberId);
  }

  @Post('image')
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  scanImage(
    @CurrentUser() user: AuthUserPayload,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: ScanImageBodyDto,
  ) {
    return this.scanService.scanImage(user, file, body?.familyMemberId);
  }

  @Get('search')
  searchBrands(@Query('q') q = '') {
    return this.scanService.searchBrandsForCorrection(q);
  }
}
