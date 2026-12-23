import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Matiere } from '../entity/matiere.entity';
import { Creneau } from '../../creneau/entity/creneau.entity';

@Injectable()
export class MatiereRepository {
  constructor(
    @InjectRepository(Matiere) private readonly repo: Repository<Matiere>,
  ) {}

  findAll(): Promise<Matiere[]> {
    return this.repo.find();
  }

  findById(id: string): Promise<Matiere | null> {
    return this.repo.findOne({ where: { id } });
  }

  create(nom: string): Promise<Matiere> {
    const matiere = this.repo.create({ nom });
    return this.repo.save(matiere);
  }

  findByNom(nom: string): Promise<Matiere | null> {
    return this.repo.findOne({ where: { nom } });
  }

  save(matiere: Matiere): Promise<Matiere> {
    return this.repo.save(matiere);
  }

  compterCreneaux(matiereId: string): Promise<number> {
    return this.repo.manager.countBy(Creneau, { matiereId });
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}
