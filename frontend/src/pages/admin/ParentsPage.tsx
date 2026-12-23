import { useEffect, useState, type FormEvent } from 'react';
import { parentApi } from '../../api/api';
import type { Eleve, Parent } from '../../types';
import { ActionsLigne } from '../../components/ActionsLigne';
import { ModaleFormulaire } from '../../components/ModaleFormulaire';

export function ParentsPage() {
  const [parents, setParents] = useState<Parent[]>([]);
  const [enfantsParParent, setEnfantsParParent] = useState<Record<string, Eleve[]>>({});
  const [form, setForm] = useState({
    nom: '',
    prenom: '',
    telephone: '',
  });
  const [erreur, setErreur] = useState<string | null>(null);
  const [enEdition, setEnEdition] = useState<Parent | null>(null);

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

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    try {
      await parentApi.create(form);
      setForm({ nom: '', prenom: '', telephone: '' });
      charger();
    } catch {
      setErreur('Impossible de créer le parent (téléphone déjà utilisé ?)');
    }
  };

  return (
    <div>
      <h1>Parents</h1>
      <p className="hint-text">
        Le rattachement parent ↔ enfant se fait au moment de l'inscription de l'élève
        (page Élèves). Ce formulaire ne sert qu'à créer un parent sans enfant pour
        l'instant.
      </p>
      <form className="card" onSubmit={onSubmit}>
        <div className="form-inline">
          <div className="form-row">
            <label>Nom</label>
            <input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required />
          </div>
          <div className="form-row">
            <label>Prénom</label>
            <input
              value={form.prenom}
              onChange={(e) => setForm({ ...form, prenom: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label>Téléphone (ex : 07 07 12 34 56)</label>
            <input
              value={form.telephone}
              onChange={(e) => setForm({ ...form, telephone: e.target.value })}
              required
            />
          </div>
          <button className="btn" type="submit">
            Créer
          </button>
        </div>
      </form>
      {erreur && <p className="error-message">{erreur}</p>}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Téléphone</th>
              <th>Enfants</th>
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
            Le nom et le téléphone servent à la connexion du parent.
          </p>
        </ModaleFormulaire>
      )}
    </div>
  );
}
