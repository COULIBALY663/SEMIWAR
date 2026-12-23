import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Eleve } from '../entity/eleve.entity';
import { User } from '../../auth/entity/user.entity';
import { Classe } from '../../classe/entity/classe.entity';
import { EleveParent } from '../../parent/entity/eleve-parent.entity';
import { Presence } from '../../presence/entity/presence.entity';
import { Appel } from '../../appel/entity/appel.entity';
import { Signalement } from '../../signalement/entity/signalement.entity';

@Injectable()
export class EleveRepository {
  constructor(
    @InjectRepository(Eleve) private readonly repo: Repository<Eleve>,
  ) {}

  findAll(): Promise<Eleve[]> {
    return this.repo.find({ relations: { classe: true } });
  }

  findById(id: string): Promise<Eleve | null> {
    return this.repo.findOne({ where: { id }, relations: { classe: true } });
  }

  findByUserId(userId: string): Promise<Eleve | null> {
    return this.repo.findOne({
      where: { userId },
      relations: { classe: true },
    });
  }

  findByClasseId(classeId: string): Promise<Eleve[]> {
    return this.repo.find({ where: { classeId }, order: { nom: 'ASC' } });
  }

  findByMatricule(matricule: string): Promise<Eleve | null> {
    return this.repo.findOne({ where: { matricule } });
  }

  create(data: Partial<Eleve>): Promise<Eleve> {
    const eleve = this.repo.create(data);
    return this.repo.save(eleve);
  }

  /**
   * Met à jour l'élève et l'email technique de son compte (dérivé du
   * matricule). Un responsable qui change de classe perd son poste.
   */
  async update(
    eleve: Eleve,
    data: Partial<Eleve>,
    emailCompte: string,
  ): Promise<void> {
    await this.repo.manager.transaction(async (manager) => {
      if (data.classeId && data.classeId !== eleve.classeId) {
        await this.libererPostes(manager, eleve.id);
      }
      await manager.update(Eleve, eleve.id, data);
      await manager.update(User, eleve.userId, { email: emailCompte });
    });
  }

  /** Vrai si l'élève figure dans un appel ou un signalement. */
  async aUnHistorique(id: string): Promise<boolean> {
    const { manager } = this.repo;
    return (
      (await manager.existsBy(Presence, { eleveId: id })) ||
      (await manager.existsBy(Appel, { effectueParEleveId: id })) ||
      (await manager.existsBy(Signalement, { eleveId: id }))
    );
  }

  /** Supprime l'élève avec ses liens parents et son compte de connexion. */
  async remove(eleve: Eleve): Promise<void> {
    await this.repo.manager.transaction(async (manager) => {
      await this.libererPostes(manager, eleve.id);
      await manager.delete(EleveParent, { eleveId: eleve.id });
      await manager.delete(Eleve, eleve.id);
      await manager.delete(User, eleve.userId);
    });
  }

  private async libererPostes(
    manager: EntityManager,
    eleveId: string,
  ): Promise<void> {
    await manager.update(Classe, { chefId: eleveId }, { chefId: null });
    await manager.update(Classe, { sousChefId: eleveId }, { sousChefId: null });
  }
}
