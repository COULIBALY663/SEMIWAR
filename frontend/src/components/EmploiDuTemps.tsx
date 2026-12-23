import { useEffect, useState, type ReactNode } from 'react';
import { creneauApi } from '../api/api';
import type { Creneau, JourSemaine } from '../types';

const JOURS: { valeur: JourSemaine; libelle: string }[] = [
  { valeur: 'LUNDI', libelle: 'Lundi' },
  { valeur: 'MARDI', libelle: 'Mardi' },
  { valeur: 'MERCREDI', libelle: 'Mercredi' },
  { valeur: 'JEUDI', libelle: 'Jeudi' },
  { valeur: 'VENDREDI', libelle: 'Vendredi' },
  { valeur: 'SAMEDI', libelle: 'Samedi' },
];

const horaire = (c: Creneau) => `${c.heureDebut.slice(0, 5)} - ${c.heureFin.slice(0, 5)}`;

interface GrilleProps {
  creneaux: Creneau[];
  /** Boutons affichés sous la matière (administration uniquement). */
  actions?: (creneau: Creneau) => ReactNode;
}

/** Emploi du temps : une ligne par horaire, une colonne par jour. */
export function EmploiDuTemps({ creneaux, actions }: GrilleProps) {
  if (creneaux.length === 0) {
    return <p className="hint-text">Aucun cours dans l'emploi du temps pour l'instant.</p>;
  }
  const horaires = [...new Set(creneaux.map(horaire))].sort();

  return (
    <div className="edt-defilement">
      <table className="edt">
        <thead>
          <tr>
            <th scope="col">Horaire</th>
            {JOURS.map((jour) => (
              <th key={jour.valeur} scope="col">
                {jour.libelle}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {horaires.map((h) => (
            <tr key={h}>
              <th scope="row">{h}</th>
              {JOURS.map((jour) => (
                <td key={jour.valeur}>
                  {creneaux
                    .filter((c) => c.jourSemaine === jour.valeur && horaire(c) === h)
                    .map((c) => (
                      <div key={c.id} className="edt-cours">
                        <strong>{c.matiere?.nom}</strong>
                        {actions?.(c)}
                      </div>
                    ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Carte en lecture seule. Passer `key={classeId}` si la classe peut changer. */
export function EmploiDuTempsClasse({ classeId }: { classeId: string }) {
  const [creneaux, setCreneaux] = useState<Creneau[] | null>(null);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    creneauApi
      .findByClasse(classeId)
      .then(setCreneaux)
      .catch(() => setErreur(true));
  }, [classeId]);

  return (
    <div className="card">
      <h3>Emploi du temps</h3>
      {erreur ? (
        <p className="error-message">Impossible de charger l'emploi du temps</p>
      ) : creneaux ? (
        <EmploiDuTemps creneaux={creneaux} />
      ) : (
        <p>Chargement...</p>
      )}
    </div>
  );
}
