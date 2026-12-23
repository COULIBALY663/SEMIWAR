import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateCreneauDto } from './create-creneau.dto';

/** Un créneau ne change pas de classe : ses appels y sont rattachés. */
export class UpdateCreneauDto extends PartialType(
  OmitType(CreateCreneauDto, ['classeId'] as const),
) {}
