import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { User } from '../entity/user.entity';
import { Role } from '../../common/enums/role.enum';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
  ) {}

  findById(id: string): Promise<User | null> {
    return this.repo.findOne({ where: { id } });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.repo.findOne({ where: { email } });
  }

  /** Comparaison insensible à la casse (`%`, `_` et `\` sont échappés). */
  findByEmailSansCasse(email: string): Promise<User | null> {
    return this.repo.findOne({
      where: { email: ILike(email.trim().replace(/[\\%_]/g, '\\$&')) },
    });
  }

  findByRole(role: Role): Promise<User[]> {
    return this.repo.find({ where: { role }, order: { createdAt: 'ASC' } });
  }

  async createUser(
    email: string,
    passwordHash: string,
    role: Role,
  ): Promise<User> {
    const user = this.repo.create({ email, passwordHash, role });
    return this.repo.save(user);
  }

  save(user: User): Promise<User> {
    return this.repo.save(user);
  }
}
