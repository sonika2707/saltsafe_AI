import { IsIn } from 'class-validator';

export class ExplainAlertsDto {
  @IsIn(['en', 'ta', 'hi'])
  lang: 'en' | 'ta' | 'hi';
}
