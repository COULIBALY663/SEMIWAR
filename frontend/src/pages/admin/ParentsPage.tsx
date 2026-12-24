import { useEffect, useState } from 'react';
import { parentApi } from '../../api/api';
import type { Eleve, Parent } from '../../types';
import { ActionsLigne } from '../../components/ActionsLigne';
import { ModaleFormulaire } from '../../components/ModaleFormulaire';

export function ParentsPage() {
  const [parents, setParents] = useState<Parent[]>([]);
  const [enfantsParParent, setEnfantsParParent] = useState<Record<string, Eleve[]>>({});
  const [enEdition, setEnEdition] = useState<Parent | null>(null);
  const [codeAReinitialiser, setCodeAReinitialiser] = useState<Parent | null>(null);

  const charger = async () => {
    const liste = await parentApi.findAll();
    setParents(liste);
    const entrees = await Promise.all(
      liste.map(async (p) => [p.id, await parentApi.enfants(p.id)] as const),
    );
    setEnfantsParParent(Object.fromEntries(entrees));
  };

  useEffect(() => {
    charger();
  }, []);

  return (
    <div>
      <h1>Parents</h1>
      <p className="hint-text">
        Un parent est ajouté au moment de l'inscription de son enfant (page Élèves).
      </p>
      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Téléphone</th>
              <th>Enfants</th>
              <th>Code</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {parents.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.prenom} {p.nom}
                </td>
                <td>{p.telephone}</td>
                <td>
                  {(enfantsParParent[p.id] ?? []).length > 0
                    ? enfantsParParent[p.id].map((e) => `${e.prenom} ${e.nom}`).join(', ')
                    : '—'}
                </td>
                <td>
                  {p.codeDefini ? (
                    <button
                      className="btn secondary petit"
                      type="button"
                      onClick={() => setCodeAReinitialiser(p)}
                    >
                      Réinitialiser
                    </button>
                  ) : (
                    'Pas encore choisi'
                  )}
                </td>
                <td>
                  <ActionsLigne
                    cible={`le parent ${p.prenom} ${p.nom}`}
                    avertissement={
                      (enfantsParParent[p.id] ?? []).length > 0
                        ? `Il ne recevra plus de SMS pour : ${enfantsParParent[p.id].map((e) => `${e.prenom} ${e.nom}`).join(', ')}.`
                        : undefined
                    }
                    onModifier={() => setEnEdition(p)}
                    onSupprimer={async () => {
                      await parentApi.remove(p.id);
                      await charger();
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {codeAReinitialiser && (
        <ModaleFormulaire
          titre="Réinitialiser le code"
          libelleAction="Réinitialiser"
          onFermer={() => setCodeAReinitialiser(null)}
          onValider={async () => {
            await parentApi.reinitialiserCode(codeAReinitialiser.id);
            await charger();
          }}
        >
          <p>
            Le code actuel de{' '}
            <strong>
              {codeAReinitialiser.prenom} {codeAReinitialiser.nom}
            </strong>{' '}
            ne fonctionnera plus. Un nouveau code sera choisi à la prochaine connexion.
          </p>
        </ModaleFormulaire>
      )}

      {enEdition && (
        <ModaleFormulaire
          titre="Modifier le parent"
          libelleAction="Enregistrer"
          onFermer={() => setEnEdition(null)}
          onValider={async () => {
            await parentApi.update(enEdition.id, {
              nom: enEdition.nom,
              prenom: enEdition.prenom,
              telephone: enEdition.telephone,
            });
            await charger();
          }}
        >
          <div className="form-row">
            <label htmlFor="edition-nom">Nom</label>
            <input
              id="edition-nom"
              value={enEdition.nom}
              onChange={(e) => setEnEdition({ ...enEdition, nom: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label htmlFor="edition-prenom">Prénom</label>
            <input
              id="edition-prenom"
              value={enEdition.prenom}
              onChange={(e) => setEnEdition({ ...enEdition, prenom: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label htmlFor="edition-telephone">Téléphone</label>
            <input
              id="edition-telephone"
              value={enEdition.telephone}
              onChange={(e) => setEnEdition({ ...enEdition, telephone: e.target.value })}
              required
            />
          </div>
          <p className="hint-text">
            Les SMS d'absence sont envoyés à ce numéro.
          </p>
        </ModaleFormulaire>
      )}
    </div>
  );
}
