import { IsBoolean } from 'class-validator';

export class ChangerStatutAdminDto {
  @IsBoolean()
  actif: boolean;
}
