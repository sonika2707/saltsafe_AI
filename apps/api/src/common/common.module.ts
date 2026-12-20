import { Global, Module } from '@nestjs/common';
import { EncryptionService } from './encryption.service';
import { GeminiService } from './gemini.service';
import { PrivacyGuard } from './privacy.guard';

@Global()
@Module({
  providers: [
    {
      provide: EncryptionService,
      useFactory: () => new EncryptionService(),
    },
    PrivacyGuard,
    GeminiService,
  ],
  exports: [EncryptionService, PrivacyGuard, GeminiService],
})
export class CommonModule {}
