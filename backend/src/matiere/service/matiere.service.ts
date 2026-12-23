import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MatiereRepository } from '../repository/matiere.repository';
import { CreateMatiereDto } from '../dto/create-matiere.dto';
import { UpdateMatiereDto } from '../dto/update-matiere.dto';

@Injectable()
export class MatiereService {
  constructor(private readonly matiereRepository: MatiereRepository) {}

  findAll() {
    return this.matiereRepository.findAll();
  }

  async findOneOrFail(id: string) {
    const matiere = await this.matiereRepository.findById(id);
    if (!matiere) {
      throw new NotFoundException('Matière introuvable');
    }
    return matiere;
  }

  create(dto: CreateMatiereDto) {
    return this.matiereRepository.create(dto.nom);
  }

  async update(id: string, dto: UpdateMatiereDto) {
    const matiere = await this.findOneOrFail(id);
    const nom = dto.nom ?? matiere.nom;
    const homonyme = await this.matiereRepository.findByNom(nom);
    if (homonyme && homonyme.id !== id) {
      throw new BadRequestException('Une matière porte déjà ce nom');
    }
    matiere.nom = nom;
    return this.matiereRepository.save(matiere);
  }

  async remove(id: string): Promise<void> {
    await this.findOneOrFail(id);
    const creneaux = await this.matiereRepository.compterCreneaux(id);
    if (creneaux) {
      throw new BadRequestException(
        `Impossible de supprimer cette matière : elle est utilisée dans ${creneaux} créneau(x)`,
      );
    }
    await this.matiereRepository.remove(id);
  }
}
