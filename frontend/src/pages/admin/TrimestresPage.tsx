import { useEffect, useState, type FormEvent } from 'react';
import { trimestreApi } from '../../api/api';
import type { Trimestre } from '../../types';
import { messageErreur } from '../../utils/messageErreur';
import { ActionsLigne } from '../../components/ActionsLigne';
import { ModaleFormulaire } from '../../components/ModaleFormulaire';

export function TrimestresPage() {
  const [trimestres, setTrimestres] = useState<Trimestre[]>([]);
  const [form, setForm] = useState({ nom: '', dateDebut: '', dateFin: '' });
  const [erreur, setErreur] = useState<string | null>(null);
  const [enEdition, setEnEdition] = useState<Trimestre | null>(null);

  const charger = () => trimestreApi.findAll().then(setTrimestres);

  useEffect(() => {
    charger();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    try {
      await trimestreApi.create(form);
      setForm({ nom: '', dateDebut: '', dateFin: '' });
      charger();
    } catch (err) {
      setErreur(messageErreur(err, 'Impossible de créer le trimestre'));
    }
  };

  return (
    <div>
      <h1>Trimestres</h1>
      <form className="card form-inline" onSubmit={onSubmit}>
        <div className="form-row">
          <label>Nom</label>
          <input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required />
        </div>
        <div className="form-row">
          <label>Début</label>
          <input
            type="date"
            value={form.dateDebut}
            onChange={(e) => setForm({ ...form, dateDebut: e.target.value })}
            required
          />
        </div>
        <div className="form-row">
          <label>Fin</label>
          <input
            type="date"
            value={form.dateFin}
            onChange={(e) => setForm({ ...form, dateFin: e.target.value })}
            required
          />
        </div>
        <button className="btn" type="submit">
          Créer
        </button>
      </form>
      {erreur && <p className="error-message">{erreur}</p>}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Nom</th>
              <th>Début</th>
              <th>Fin</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {trimestres.map((t) => (
              <tr key={t.id}>
                <td>{t.nom}</td>
                <td>{t.dateDebut}</td>
                <td>{t.dateFin}</td>
                <td>
                  <ActionsLigne
                    cible={`le trimestre ${t.nom}`}
                    onModifier={() => setEnEdition(t)}
                    onSupprimer={async () => {
                      await trimestreApi.remove(t.id);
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
          titre="Modifier le trimestre"
          libelleAction="Enregistrer"
          onFermer={() => setEnEdition(null)}
          onValider={async () => {
            await trimestreApi.update(enEdition.id, {
              nom: enEdition.nom,
              dateDebut: enEdition.dateDebut,
              dateFin: enEdition.dateFin,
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
            <label htmlFor="edition-dateDebut">Début</label>
            <input
              id="edition-dateDebut"
              type="date"
              value={enEdition.dateDebut}
              onChange={(e) => setEnEdition({ ...enEdition, dateDebut: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label htmlFor="edition-dateFin">Fin</label>
            <input
              id="edition-dateFin"
              type="date"
              value={enEdition.dateFin}
              onChange={(e) => setEnEdition({ ...enEdition, dateFin: e.target.value })}
              required
            />
          </div>
        </ModaleFormulaire>
      )}
    </div>
  );
}
