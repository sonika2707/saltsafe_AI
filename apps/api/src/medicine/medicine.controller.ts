import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthUserPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FamilyModule } from '../family/family.module';
import { AddMedicineDto } from './medicine.dto';
import { MedicineService } from './medicine.service';

@Controller('members/:memberId/medicines')
@UseGuards(JwtAuthGuard)
export class MedicineController {
  constructor(private readonly medicineService: MedicineService) {}

  @Get()
  list(@CurrentUser() user: AuthUserPayload, @Param('memberId') memberId: string) {
    return this.medicineService.listActiveMedicines(user, memberId);
  }

  @Post()
  add(
    @CurrentUser() user: AuthUserPayload,
    @Param('memberId') memberId: string,
    @Body() dto: AddMedicineDto,
  ) {
    return this.medicineService.addMedicine(user, memberId, dto);
  }

  @Delete(':medicineId')
  remove(
    @CurrentUser() user: AuthUserPayload,
    @Param('memberId') memberId: string,
    @Param('medicineId') medicineId: string,
  ) {
    return this.medicineService.removeMedicine(user, memberId, medicineId);
  }
}
