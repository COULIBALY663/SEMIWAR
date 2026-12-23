import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TrimestreRepository } from '../repository/trimestre.repository';
import { CreateTrimestreDto } from '../dto/create-trimestre.dto';
import { UpdateTrimestreDto } from '../dto/update-trimestre.dto';

@Injectable()
export class TrimestreService {
  constructor(private readonly trimestreRepository: TrimestreRepository) {}

  findAll() {
    return this.trimestreRepository.findAll();
  }

  async findOneOrFail(id: string) {
    const trimestre = await this.trimestreRepository.findById(id);
    if (!trimestre) {
      throw new NotFoundException('Trimestre introuvable');
    }
    return trimestre;
  }

  async findEnCoursOrFail(date: Date = new Date()) {
    const iso = date.toISOString().slice(0, 10);
    const trimestre = await this.trimestreRepository.findEnCours(iso);
    if (!trimestre) {
      throw new NotFoundException("Aucun trimestre en cours à cette date");
    }
    return trimestre;
  }

  async create(dto: CreateTrimestreDto) {
    this.verifierDates(dto.dateDebut, dto.dateFin);
    return this.trimestreRepository.create(dto);
  }

  async update(id: string, dto: UpdateTrimestreDto) {
    const trimestre = await this.findOneOrFail(id);
    trimestre.nom = dto.nom ?? trimestre.nom;
    trimestre.dateDebut = dto.dateDebut ?? trimestre.dateDebut;
    trimestre.dateFin = dto.dateFin ?? trimestre.dateFin;
    this.verifierDates(trimestre.dateDebut, trimestre.dateFin);
    return this.trimestreRepository.save(trimestre);
  }

  async remove(id: string): Promise<void> {
    await this.findOneOrFail(id);
    const signalements = await this.trimestreRepository.compterSignalements(id);
    if (signalements) {
      throw new BadRequestException(
        `Impossible de supprimer ce trimestre : ${signalements} signalement(s) y sont rattachés`,
      );
    }
    await this.trimestreRepository.remove(id);
  }

  private verifierDates(debut: string, fin: string): void {
    if (fin <= debut) {
      throw new BadRequestException(
        'La date de fin doit être après la date de début',
      );
    }
  }
}
