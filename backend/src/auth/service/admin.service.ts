import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '../../common/enums/role.enum';
import { CreateAdminDto } from '../dto/create-admin.dto';
import { User } from '../entity/user.entity';
import { UserRepository } from '../repository/user.repository';
import { AuthService } from './auth.service';

/** Compte tel qu'exposé par l'API : jamais le hash du mot de passe. */
export type AdminPublic = Pick<User, 'id' | 'email' | 'actif' | 'createdAt'>;

const versPublic = ({ id, email, actif, createdAt }: User): AdminPublic => ({
  id,
  email,
  actif,
  createdAt,
});

@Injectable()
export class AdminService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly authService: AuthService,
  ) {}

  async findAll(): Promise<AdminPublic[]> {
    const admins = await this.userRepository.findByRole(Role.ADMIN);
    return admins.map(versPublic);
  }

  async create(dto: CreateAdminDto): Promise<AdminPublic> {
    if (await this.userRepository.findByEmailSansCasse(dto.email)) {
      throw new BadRequestException('Un compte existe déjà avec cet email');
    }
    return versPublic(
      await this.authService.createAccount(dto.email, dto.password, Role.ADMIN),
    );
  }

  /**
   * Nul ne peut désactiver son propre compte : l'auteur de l'action reste
   * donc actif, et il y a toujours au moins un administrateur.
   */
  async changerStatut(
    auteurId: string,
    id: string,
    actif: boolean,
  ): Promise<AdminPublic> {
    const admin = await this.userRepository.findById(id);
    if (!admin || admin.role !== Role.ADMIN) {
      throw new NotFoundException('Administrateur introuvable');
    }
    if (!actif && id === auteurId) {
      throw new BadRequestException(
        'Vous ne pouvez pas désactiver votre propre compte',
      );
    }
    admin.actif = actif;
    return versPublic(await this.userRepository.save(admin));
  }
}
