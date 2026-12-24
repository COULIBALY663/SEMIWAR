import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { ParentRepository } from '../repository/parent.repository';
import { CreateParentDto } from '../dto/create-parent.dto';
import { UpdateParentDto } from '../dto/update-parent.dto';
import { InscrireEleveDto } from '../dto/inscrire-eleve.dto';
import { ImporterElevesDto, ResultatImportLigne } from '../dto/importer-eleves.dto';
import { AuthService } from '../../auth/service/auth.service';
import { EleveService } from '../../eleve/service/eleve.service';
import { Role } from '../../common/enums/role.enum';
import { Parent } from '../entity/parent.entity';
import { Eleve } from '../../eleve/entity/eleve.entity';

@Injectable()
export class ParentService {
  constructor(
    private readonly parentRepository: ParentRepository,
    private readonly authService: AuthService,
    private readonly eleveService: EleveService,
  ) {}

  findAll(): Promise<Parent[]> {
    return this.parentRepository.findAll();
  }

  async findOneOrFail(id: string): Promise<Parent> {
    const parent = await this.parentRepository.findById(id);
    if (!parent) {
      throw new NotFoundException('Parent introuvable');
    }
    return parent;
  }

  async findByUserIdOrFail(userId: string): Promise<Parent> {
    const parent = await this.parentRepository.findByUserId(userId);
    if (!parent) {
      throw new NotFoundException('Aucun profil parent pour ce compte');
    }
    return parent;
  }

  private emailTechnique(telephone: string): string {
    return `parent-${telephone.replace(/[^a-z0-9]+/gi, '-')}@parents.internal`;
  }

  async create(dto: CreateParentDto): Promise<Parent> {
    if ((await this.parentRepository.findByTelephone(dto.telephone)).length) {
      throw new BadRequestException('Ce téléphone est déjà utilisé');
    }
    const emailTechnique = this.emailTechnique(dto.telephone);
    const motDePasseTechnique = randomBytes(24).toString('hex');
    const user = await this.authService.createAccount(
      emailTechnique,
      motDePasseTechnique,
      Role.PARENT,
    );
    return this.parentRepository.create({
      userId: user.id,
      nom: dto.nom,
      prenom: dto.prenom,
      telephone: dto.telephone,
    });
  }

  async update(id: string, dto: UpdateParentDto): Promise<Parent> {
    const parent = await this.findOneOrFail(id);
    const telephone = dto.telephone ?? parent.telephone;
    const email = this.emailTechnique(telephone);
    if (telephone !== parent.telephone) {
      const homonymes = await this.parentRepository.findByTelephone(telephone);
      if (
        homonymes.some((p) => p.id !== id) ||
        (await this.authService.emailPrisParUnAutre(email, parent.userId))
      ) {
        throw new BadRequestException('Ce téléphone est déjà utilisé');
      }
    }
    await this.parentRepository.update(
      parent,
      {
        nom: dto.nom ?? parent.nom,
        prenom: dto.prenom ?? parent.prenom,
        telephone,
      },
      email,
    );
    return this.findOneOrFail(id);
  }

  async remove(id: string): Promise<void> {
    const parent = await this.findOneOrFail(id);
    await this.parentRepository.remove(parent);
  }

  /**
   * Retrouve un parent par téléphone + nom de famille. Le nom seul ne suffit
   * pas : plusieurs familles portent le même.
   */
  async identifier(telephone: string, nom: string): Promise<Parent> {
    const parents = await this.parentRepository.findByTelephone(telephone);
    const parent = parents.find(
      (p) => this.nomComparable(p.nom) === this.nomComparable(nom),
    );
    if (!parent) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    return parent;
  }

  /** « Koné », « KONE » et « kone » désignent le même nom. */
  private nomComparable(nom: string): string {
    return nom
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLowerCase();
  }

  /** Première connexion : le parent choisit son code à 4 chiffres. */
  async premiereConnexion(telephone: string, nom: string, code: string) {
    const parent = await this.identifier(telephone, nom);
    const hash = await this.authService.hashPassword(code);
    if (!(await this.parentRepository.definirCode(parent, hash))) {
      throw new BadRequestException(
        'Un code existe déjà pour ce compte : connectez-vous avec ce code',
      );
    }
    return this.authService.loginAvecMotDePasse(parent.userId, code);
  }

  /** Connexions suivantes : téléphone + nom de famille + code. */
  async login(telephone: string, nom: string, code: string) {
    const parent = await this.identifier(telephone, nom);
    if (!parent.codeDefini) {
      throw new BadRequestException(
        "Vous n'avez pas encore choisi votre code à 4 chiffres",
      );
    }
    return this.authService.loginAvecMotDePasse(parent.userId, code);
  }

  /** Réservé à l'administrateur, pour un parent qui a oublié son code. */
  async reinitialiserCode(id: string): Promise<void> {
    await this.findOneOrFail(id);
    await this.parentRepository.reinitialiserCode(id);
  }

  async lierEnfant(parentId: string, eleveId: string) {
    await this.findOneOrFail(parentId);
    await this.eleveService.findOneOrFail(eleveId);
    const dejaLie = await this.parentRepository.lienExiste(parentId, eleveId);
    if (dejaLie) {
      throw new BadRequestException('Cet élève est déjà lié à ce parent');
    }
    return this.parentRepository.lierEnfant(parentId, eleveId);
  }

  async findEnfants(parentId: string) {
    await this.findOneOrFail(parentId);
    return this.parentRepository.findEnfants(parentId);
  }

  async findParentsEleve(eleveId: string): Promise<Parent[]> {
    await this.eleveService.findOneOrFail(eleveId);
    return this.parentRepository.findParentsByEleveId(eleveId);
  }

  /**
   * Rattache un parent à un élève déjà inscrit. Un numéro connu désigne le
   * parent existant, à condition que le nom corresponde : sinon les SMS
   * partiraient à la mauvaise personne.
   */
  async ajouterParentEleve(
    eleveId: string,
    dto: CreateParentDto,
  ): Promise<Parent> {
    await this.eleveService.findOneOrFail(eleveId);
    const existants = await this.parentRepository.findByTelephone(
      dto.telephone,
    );
    const existant = existants.find(
      (p) => p.nom.trim().toLowerCase() === dto.nom.trim().toLowerCase(),
    );
    if (existants.length && !existant) {
      const { prenom, nom } = existants[0];
      throw new BadRequestException(
        `Ce téléphone appartient déjà au parent ${prenom} ${nom}`,
      );
    }
    const parent = existant ?? (await this.create(dto));
    await this.lierEnfant(parent.id, eleveId);
    return parent;
  }

  /**
   * Inscrit un élève et, si les informations sont fournies, son parent en
   * une seule opération : le parent est réutilisé s'il existe déjà avec ce
   * téléphone (fratrie), sinon créé, puis lié à l'élève.
   */
  async inscrireEleve(dto: InscrireEleveDto): Promise<Eleve> {
    const eleve = await this.eleveService.create(dto);

    if (dto.parent) {
      const [parentExistant] = await this.parentRepository.findByTelephone(
        dto.parent.telephone,
      );
      const parent = parentExistant ?? (await this.create(dto.parent));
      await this.lierEnfant(parent.id, eleve.id);
    }

    return eleve;
  }

  /**
   * Import en masse depuis un fichier Excel (lu côté navigateur). Chaque
   * ligne est traitée indépendamment : un matricule déjà inscrit est ignoré
   * et une erreur sur une ligne n'empêche pas l'import des suivantes.
   */
  async importerEleves(dto: ImporterElevesDto): Promise<ResultatImportLigne[]> {
    const resultats: ResultatImportLigne[] = [];
    for (const ligne of dto.eleves) {
      const matricule = ligne.matricule.trim();
      try {
        if (await this.eleveService.matriculeExiste(matricule)) {
          resultats.push({ matricule, statut: 'IGNORE', message: 'Matricule déjà inscrit' });
          continue;
        }
        const parentRenseigne =
          ligne.parentNom?.trim() && ligne.parentPrenom?.trim() && ligne.parentTelephone?.trim();
        await this.inscrireEleve({
          matricule,
          nom: ligne.nom.trim(),
          prenom: ligne.prenom.trim(),
          dateNaissance: ligne.dateNaissance,
          classeId: dto.classeId,
          parent: parentRenseigne
            ? {
                nom: ligne.parentNom!.trim(),
                prenom: ligne.parentPrenom!.trim(),
                telephone: ligne.parentTelephone!.trim(),
              }
            : undefined,
        });
        resultats.push({ matricule, statut: 'CREE' });
      } catch (error) {
        const doublon = (error as { code?: string }).code === '23505';
        resultats.push({
          matricule,
          statut: 'ERREUR',
          message: doublon
            ? 'Doublon : matricule ou téléphone déjà utilisé'
            : (error as Error).message,
        });
      }
    }
    return resultats;
  }
}
