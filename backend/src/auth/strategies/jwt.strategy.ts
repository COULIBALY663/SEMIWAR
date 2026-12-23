import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '../../common/enums/role.enum';
import { UserRepository } from '../repository/user.repository';
import { AuthenticatedUser, JwtPayload } from '../service/auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly userRepository: UserRepository,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') as string,
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    // Un administrateur désactivé perd l'accès tout de suite, sans attendre
    // l'expiration de son jeton.
    if (payload.role === Role.ADMIN) {
      const admin = await this.userRepository.findById(payload.sub);
      if (!admin?.actif) throw new UnauthorizedException('Compte désactivé');
    }
    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      acces: payload.acces,
    };
  }
}
