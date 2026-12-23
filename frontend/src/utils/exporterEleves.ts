import writeXlsxFile from 'write-excel-file/browser';
import type { Eleve } from '../types';

const ENTETES = ['Matricule', 'Nom', 'Prénom', 'Date de naissance', 'Classe'];

/** Télécharge la liste en .xlsx, triée par classe puis par nom. */
export function exporterEleves(
  eleves: Eleve[],
  classeNom: (classeId: string) => string,
  nomFichier: string,
) {
  const lignes = eleves
    .map((e) => [
      e.matricule,
      e.nom,
      e.prenom,
      e.dateNaissance.split('-').reverse().join('/'),
      classeNom(e.classeId),
    ])
    .sort(
      (a, b) =>
        a[4].localeCompare(b[4], 'fr') ||
        a[1].localeCompare(b[1], 'fr') ||
        a[2].localeCompare(b[2], 'fr'),
    );
  return writeXlsxFile(
    [ENTETES.map((value) => ({ value, fontWeight: 'bold' as const })), ...lignes],
    { columns: ENTETES.map(() => ({ width: 22 })) },
  ).toFile(nomFichier);
}
