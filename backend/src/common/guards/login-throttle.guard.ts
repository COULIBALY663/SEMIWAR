import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { normaliserTelephone } from '../utils/normaliser-telephone';

interface Tentatives {
  count: number;
  resetAt: number;
}

const FENETRE_MS = 60_000;
const FENETRE_CODE_MS = 15 * 60_000;
const MAX_TENTATIVES = 5;
const ROUTES_PARENT = ['verifierParent', 'premiereConnexionParent', 'loginParent'];
const ROUTES_CODE = ['loginChef', 'premiereConnexionParent', 'loginParent'];

/**
 * Anti-bruteforce minimal pour les routes de connexion : au-delà de
 * MAX_TENTATIVES sur une fenêtre glissante de FENETRE_MS pour un même
 * couple (IP, identifiant présenté), renvoie 429.
 *
 * Les codes du chef et du parent n'ont que 4 chiffres : leurs essais sont
 * comptés par matricule ou téléphone, quelle que soit l'IP, sur une fenêtre
 * plus longue.
 *
 * Stockage en mémoire du process : suffisant en mono-instance ; prévoir un
 * store partagé (Redis) avant tout scale-out horizontal.
 */
@Injectable()
export class LoginThrottleGuard implements CanActivate {
  private readonly tentatives = new Map<string, Tentatives>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const body = (request.body ?? {}) as Record<string, unknown>;
    // L'identifiant dépend de la route et non des champs présents : sinon un
    // champ superflu dans la requête suffirait à contourner la limite.
    const route = context.getHandler().name;
    const identifiant = (
      route === 'login'
        ? String(body.email ?? '')
        : ROUTES_PARENT.includes(route)
          ? normaliserTelephone(String(body.telephone ?? ''))
          : String(body.matricule ?? '')
    ).toLowerCase();
    const parCode = ROUTES_CODE.includes(route);
    const cle = parCode
      ? `${route}:${identifiant}`
      : `${route}:${request.ip}:${identifiant}`;
    const fenetre = parCode ? FENETRE_CODE_MS : FENETRE_MS;

    this.purgerEntreesExpirees();

    const maintenant = Date.now();
    const entree = this.tentatives.get(cle);

    if (!entree || entree.resetAt <= maintenant) {
      this.tentatives.set(cle, { count: 1, resetAt: maintenant + fenetre });
      return true;
    }

    if (entree.count >= MAX_TENTATIVES) {
      throw new HttpException(
        `Trop de tentatives de connexion, réessayez dans ${Math.ceil((entree.resetAt - maintenant) / 60_000)} minute(s).`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entree.count += 1;
    return true;
  }

  private purgerEntreesExpirees(): void {
    if (this.tentatives.size < 10_000) {
      return;
    }
    const maintenant = Date.now();
    for (const [cle, entree] of this.tentatives) {
      if (entree.resetAt <= maintenant) {
        this.tentatives.delete(cle);
      }
    }
  }
}
