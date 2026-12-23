import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/service/auth.service';
import { Role } from '../enums/role.enum';

/**
 * Le matricule seul (connu des camarades) ouvre l'espace élève : il ne doit
 * donner accès ni à l'appel ni aux présences de la classe, même si l'élève
 * est chef. Il faut une session ouverte avec le code du chef.
 */
@Injectable()
export class SessionChefGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context
      .switchToHttp()
      .getRequest<{ user: AuthenticatedUser }>();
    if (user.role === Role.ELEVE && user.acces !== 'CHEF') {
      throw new ForbiddenException(
        'Connectez-vous avec votre code de chef de classe',
      );
    }
    return true;
  }
}
