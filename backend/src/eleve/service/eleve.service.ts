import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { EleveRepository } from '../repository/eleve.repository';
import { CreateEleveDto } from '../dto/create-eleve.dto';
import { UpdateEleveDto } from '../dto/update-eleve.dto';
import { AuthService } from '../../auth/service/auth.service';
import { Role } from '../../common/enums/role.enum';
import { Eleve } from '../entity/eleve.entity';
import { genererCodeChef } from '../../common/utils/generer-mot-de-passe';

@Injectable()
export class EleveService {
  constructor(
    private readonly eleveRepository: EleveRepository,
    private readonly authService: AuthService,
  ) {}

  findAll(): Promise<Eleve[]> {
    return this.eleveRepository.findAll();
  }

  async findOneOrFail(id: string): Promise<Eleve> {
    const eleve = await this.eleveRepository.findById(id);
    if (!eleve) {
      throw new NotFoundException('Élève introuvable');
    }
    return eleve;
  }

  findByClasse(classeId: string): Promise<Eleve[]> {
    return this.eleveRepository.findByClasseId(classeId);
  }

  async findByUserIdOrFail(userId: string): Promise<Eleve> {
    const eleve = await this.eleveRepository.findByUserId(userId);
    if (!eleve) {
      throw new NotFoundException('Aucun profil élève pour ce compte');
    }
    return eleve;
  }

  async matriculeExiste(matricule: string): Promise<boolean> {
    return (await this.eleveRepository.findByMatricule(matricule)) !== null;
  }

  private emailTechnique(matricule: string): string {
    return `eleve-${matricule.toLowerCase().replace(/[^a-z0-9]+/g, '-')}@eleves.internal`;
  }

  async create(dto: CreateEleveDto): Promise<Eleve> {
    const emailTechnique = this.emailTechnique(dto.matricule);
    const motDePasseTechnique = randomBytes(24).toString('hex');
    const user = await this.authService.createAccount(
      emailTechnique,
      motDePasseTechnique,
      Role.ELEVE,
    );
    return this.eleveRepository.create({
      userId: user.id,
      nom: dto.nom,
      prenom: dto.prenom,
      matricule: dto.matricule,
      dateNaissance: dto.dateNaissance,
      classeId: dto.classeId,
    });
  }

  /**
   * Consultation par matricule seul, par l'élève ou son parent. Cette session
   * ne permet pas de faire l'appel (voir SessionChefGuard).
   */
  async login(matricule: string, acces: 'ELEVE' | 'PARENT') {
    const eleve = await this.eleveRepository.findByMatricule(matricule);
    if (!eleve) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    return this.authService.issueTokenForUserId(eleve.userId, acces);
  }

  /**
   * Connexion chef/sous-chef de classe : matricule + code à 4 chiffres
   * donné par l'administrateur, qui protège le droit de faire l'appel.
   */
  async loginAvecMotDePasse(matricule: string, password: string) {
    const eleve = await this.eleveRepository.findByMatricule(matricule);
    if (!eleve) {
      throw new UnauthorizedException('Identifiants invalides');
    }
    return this.authService.loginAvecMotDePasse(eleve.userId, password);
  }

  /**
   * Réservé à l'administrateur : (re)génère un mot de passe pour un élève
   * (typiquement un chef/sous-chef de classe qui l'a oublié) et le renvoie
   * en clair une seule fois — il n'est jamais stocké ni consultable après
   * coup, seule une nouvelle réinitialisation permet de "le redonner".
   */
  async reinitialiserMotDePasse(id: string): Promise<string> {
    const eleve = await this.findOneOrFail(id);
    const motDePasse = genererCodeChef();
    await this.authService.redefinirMotDePasse(eleve.userId, motDePasse);
    return motDePasse;
  }

  async update(id: string, dto: UpdateEleveDto): Promise<Eleve> {
    const eleve = await this.findOneOrFail(id);
    const matricule = dto.matricule ?? eleve.matricule;
    const email = this.emailTechnique(matricule);
    if (matricule !== eleve.matricule) {
      const homonyme = await this.eleveRepository.findByMatricule(matricule);
      if (
        homonyme ||
        (await this.authService.emailPrisParUnAutre(email, eleve.userId))
      ) {
        throw new BadRequestException('Ce matricule est déjà utilisé');
      }
    }
    await this.eleveRepository.update(
      eleve,
      {
        nom: dto.nom ?? eleve.nom,
        prenom: dto.prenom ?? eleve.prenom,
        matricule,
        dateNaissance: dto.dateNaissance ?? eleve.dateNaissance,
        classeId: dto.classeId ?? eleve.classeId,
      },
      email,
    );
    return this.findOneOrFail(id);
  }

  async remove(id: string): Promise<void> {
    const eleve = await this.findOneOrFail(id);
    if (await this.eleveRepository.aUnHistorique(id)) {
      throw new BadRequestException(
        "Impossible de supprimer cet élève : il figure déjà dans des appels ou des signalements, dont l'historique doit être conservé",
      );
    }
    await this.eleveRepository.remove(eleve);
  }
}
