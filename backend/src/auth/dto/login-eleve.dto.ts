import { IsNotEmpty, IsString } from 'class-validator';

export class LoginEleveDto {
  @IsString()
  @IsNotEmpty()
  matricule: string;
}
