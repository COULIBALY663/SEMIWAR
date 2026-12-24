import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import { Parent } from '../entity/parent.entity';
import { EleveParent } from '../entity/eleve-parent.entity';
import { variantesTelephone } from '../../common/utils/normaliser-telephone';
import { User } from '../../auth/entity/user.entity';

@Injectable()
export class ParentRepository {
  constructor(
    @InjectRepository(Parent) private readonly repo: Repository<Parent>,
    @InjectRepository(EleveParent)
    private readonly eleveParentRepo: Repository<EleveParent>,
  ) {}

  findAll(): Promise<Parent[]> {
    return this.repo.find();
  }

  findById(id: string): Promise<Parent | null> {
    return this.repo.findOne({ where: { id } });
  }

  findByUserId(userId: string): Promise<Parent | null> {
    return this.repo.findOne({ where: { userId } });
  }

  /** Compare les chiffres seuls : espaces, tirets et indicatif sont ignorés. */
  async findByTelephone(telephone: string): Promise<Parent[]> {
    const variantes = variantesTelephone(telephone);
    if (variantes.length === 0) return [];
    return this.repo.find({
      where: {
        telephone: Raw(
          (colonne) =>
            `regexp_replace(${colonne}, '[^0-9]', '', 'g') IN (:...variantes)`,
          { variantes },
        ),
      },
    });
  }

  create(data: Partial<Parent>): Promise<Parent> {
    const parent = this.repo.create(data);
    return this.repo.save(parent);
  }

  async lierEnfant(parentId: string, eleveId: string): Promise<EleveParent> {
    const lien = this.eleveParentRepo.create({ parentId, eleveId });
    return this.eleveParentRepo.save(lien);
  }

  async findEnfants(parentId: string) {
    const liens = await this.eleveParentRepo.find({
      where: { parentId },
      relations: { eleve: { classe: true } },
    });
    return liens.map((l) => l.eleve);
  }

  async findParentsByEleveId(eleveId: string): Promise<Parent[]> {
    const liens = await this.eleveParentRepo.find({
      where: { eleveId },
      relations: { parent: true },
    });
    return liens.map((l) => l.parent);
  }

  async lienExiste(parentId: string, eleveId: string): Promise<boolean> {
    const count = await this.eleveParentRepo.count({
      where: { parentId, eleveId },
    });
    return count > 0;
  }

  /** Met à jour le parent et l'email technique de son compte (dérivé du téléphone). */
  async update(
    parent: Parent,
    data: Partial<Parent>,
    emailCompte: string,
  ): Promise<void> {
    await this.repo.manager.transaction(async (manager) => {
      await manager.update(Parent, parent.id, data);
      await manager.update(User, parent.userId, { email: emailCompte });
    });
  }

  /**
   * Enregistre le code choisi à la première connexion. Renvoie false si un
   * code existe déjà : la condition est dans la requête pour que deux
   * premières connexions simultanées ne s'écrasent pas.
   */
  async definirCode(parent: Parent, passwordHash: string): Promise<boolean> {
    return this.repo.manager.transaction(async (manager) => {
      const { affected } = await manager.update(
        Parent,
        { id: parent.id, codeDefini: false },
        { codeDefini: true },
      );
      if (!affected) return false;
      await manager.update(User, parent.userId, { passwordHash });
      return true;
    });
  }

  /** Oublie le code : le parent en choisira un nouveau à sa connexion. */
  async reinitialiserCode(id: string): Promise<void> {
    await this.repo.update(id, { codeDefini: false });
  }

  /** Supprime le parent, ses liens avec ses enfants et son compte de connexion. */
  async remove(parent: Parent): Promise<void> {
    await this.repo.manager.transaction(async (manager) => {
      await manager.delete(EleveParent, { parentId: parent.id });
      await manager.delete(Parent, parent.id);
      await manager.delete(User, parent.userId);
    });
  }
}
