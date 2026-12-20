import { BadRequestException, Injectable } from '@nestjs/common';
import { AuthUserPayload } from '../auth/auth.types';
import { CheckService } from '../check/check.service';
import { ExplainService, SupportedLang } from '../explain/explain.service';
import { AddMedicineDto } from '../medicine/medicine.dto';
import { MedicineService, MemberMedicineView } from '../medicine/medicine.service';
import { ScanService } from '../scan/scan.service';

@Injectable()
export class CoordinatorService {
  constructor(
    private readonly scanService: ScanService,
    private readonly medicineService: MedicineService,
    private readonly checkService: CheckService,
    private readonly explainService: ExplainService,
  ) {}

  async scanAndMatch(
    user: AuthUserPayload,
    params: { memberId?: string; text?: string; file?: Express.Multer.File },
  ) {
    if (params.file) {
      return this.scanService.scanImage(user, params.file, params.memberId);
    }
    if (params.text) {
      return this.scanService.scanText(user, params.text, params.memberId);
    }
    throw new BadRequestException('Either text or image file is required');
  }

  async confirmCheckAndExplain(
    user: AuthUserPayload,
    memberId: string,
    confirmations: AddMedicineDto[],
    lang: SupportedLang = 'en',
  ) {
    const addedMedicines: MemberMedicineView[] = [];
    for (const item of confirmations) {
      const added = await this.medicineService.addMedicine(user, memberId, item);
      addedMedicines.push(added);
    }

    const checkResult = await this.checkService.runCheck(user, memberId);
    const explainResult = await this.explainService.explainMemberAlerts(user, memberId, lang);

    return {
      familyMemberId: memberId,
      addedMedicines,
      duplicates: checkResult.duplicates,
      interactions: checkResult.interactions,
      alerts: explainResult.alerts,
      explanationResults: explainResult.results,
      lang,
    };
  }
}
