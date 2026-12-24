import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class IdentiteParentDto {
  @IsString()
  @IsNotEmpty()
  telephone: string;

  @IsString()
  @IsNotEmpty()
  nom: string;
}

export class LoginParentDto extends IdentiteParentDto {
  @Matches(/^[0-9]{4}$/, { message: 'Le code doit contenir 4 chiffres' })
  code: string;
}
