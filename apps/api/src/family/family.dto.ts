import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateFamilyMemberDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  relationship: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class InviteCaregiverDto {
  @IsEmail()
  caregiverEmail: string;
}

export class AcceptInviteDto {
  @IsString()
  @MinLength(16)
  token: string;
}
