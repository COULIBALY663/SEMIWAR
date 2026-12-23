import axios from 'axios';

/** Message renvoyé par le serveur pour un refus métier (400/404/429), sinon `defaut`. */
export function messageErreur(erreur: unknown, defaut: string): string {
  if (axios.isAxiosError<{ message?: string | string[] }>(erreur)) {
    const statut = erreur.response?.status;
    const message = erreur.response?.data?.message;
    if (message && (statut === 400 || statut === 404 || statut === 429)) {
      return Array.isArray(message) ? message.join(', ') : message;
    }
  }
  return defaut;
}
