import { randomInt } from 'node:crypto';

/**
 * Code à 4 chiffres du chef ou sous-chef de classe. Il n'y a que 10 000
 * possibilités : LoginThrottleGuard limite strictement les essais.
 */
export function genererCodeChef(): string {
  return String(randomInt(10_000)).padStart(4, '0');
}
