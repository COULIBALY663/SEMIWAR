import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CreneauRepository } from '../repository/creneau.repository';
import { CreateCreneauDto } from '../dto/create-creneau.dto';
import { UpdateCreneauDto } from '../dto/update-creneau.dto';

@Injectable()
export class CreneauService {
  constructor(private readonly creneauRepository: CreneauRepository) {}

  findByClasse(classeId: string) {
    return this.creneauRepository.findByClasseId(classeId);
  }

  async findOneOrFail(id: string) {
    const creneau = await this.creneauRepository.findById(id);
    if (!creneau) {
      throw new NotFoundException('Créneau introuvable');
    }
    return creneau;
  }

  async create(dto: CreateCreneauDto) {
    this.verifierHoraire(dto.heureDebut, dto.heureFin);
    return this.creneauRepository.create(dto);
  }

  async update(id: string, dto: UpdateCreneauDto) {
    const creneau = await this.findOneOrFail(id);
    const heureDebut = dto.heureDebut ?? creneau.heureDebut;
    const heureFin = dto.heureFin ?? creneau.heureFin;
    this.verifierHoraire(heureDebut, heureFin);
    await this.creneauRepository.update(id, {
      matiereId: dto.matiereId ?? creneau.matiereId,
      jourSemaine: dto.jourSemaine ?? creneau.jourSemaine,
      heureDebut,
      heureFin,
    });
    return this.findOneOrFail(id);
  }

  async remove(id: string): Promise<void> {
    await this.findOneOrFail(id);
    const appels = await this.creneauRepository.compterAppels(id);
    if (appels) {
      throw new BadRequestException(
        `Impossible de supprimer ce créneau : ${appels} appel(s) y sont rattachés`,
      );
    }
    await this.creneauRepository.remove(id);
  }

  /** La base renvoie HH:mm:ss, les formulaires HH:mm : on compare HH:mm. */
  private verifierHoraire(debut: string, fin: string): void {
    if (fin.slice(0, 5) <= debut.slice(0, 5)) {
      throw new BadRequestException(
        "L'heure de fin doit être après l'heure de début",
      );
    }
  }
}
