import { IsString, MaxLength, MinLength } from 'class-validator';

export class VerifyQrDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  qrPayload: string;

  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  labelText: string;
}
