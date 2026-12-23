import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { classeApi } from '../../api/api';
import type { Classe, NiveauClasse } from '../../types';
import { ActionsLigne } from '../../components/ActionsLigne';
import { ModaleFormulaire } from '../../components/ModaleFormulaire';

const NIVEAUX: NiveauClasse[] = ['BT1', 'BT2', 'BT3'];

export function ClassesPage() {
  const [classes, setClasses] = useState<Classe[]>([]);
  const [niveau, setNiveau] = useState<NiveauClasse>('BT1');
  const [filiere, setFiliere] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [enEdition, setEnEdition] = useState<Classe | null>(null);

  const charger = () => classeApi.findAll().then(setClasses);

  useEffect(() => {
    charger();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    try {
      await classeApi.create({ niveau, filiere });
      setNiveau('BT1');
      setFiliere('');
      charger();
    } catch {
      setErreur('Impossible de créer la classe (filière déjà utilisée pour ce niveau ?)');
    }
  };

  return (
    <div>
      <h1>Classes</h1>
      <form className="card form-inline" onSubmit={onSubmit}>
        <div className="form-row">
          <label htmlFor="niveau">Niveau</label>
          <select
            id="niveau"
            value={niveau}
            onChange={(e) => setNiveau(e.target.value as NiveauClasse)}
            required
          >
            {NIVEAUX.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row">
          <label htmlFor="filiere">Filière</label>
          <input
            id="filiere"
            value={filiere}
            onChange={(e) => setFiliere(e.target.value)}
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
              <th>Niveau</th>
              <th>Filière</th>
              <th>Chef</th>
              <th>Sous-chef</th>
              <th></th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {classes.map((c) => (
              <tr key={c.id}>
                <td>{c.nom}</td>
                <td>{c.niveau}</td>
                <td>{c.filiere}</td>
                <td>{c.chef ? `${c.chef.prenom} ${c.chef.nom}` : '—'}</td>
                <td>{c.sousChef ? `${c.sousChef.prenom} ${c.sousChef.nom}` : '—'}</td>
                <td>
                  <Link to={`/admin/classes/${c.id}`}>Gérer</Link>
                </td>
                <td>
                  <ActionsLigne
                    cible={`la classe ${c.nom}`}
                    onModifier={() => setEnEdition(c)}
                    onSupprimer={async () => {
                      await classeApi.remove(c.id);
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
          titre="Modifier la classe"
          libelleAction="Enregistrer"
          onFermer={() => setEnEdition(null)}
          onValider={async () => {
            await classeApi.update(enEdition.id, {
              niveau: enEdition.niveau,
              filiere: enEdition.filiere,
            });
            await charger();
          }}
        >
          <div className="form-row">
            <label htmlFor="edition-niveau">Niveau</label>
            <select
              id="edition-niveau"
              value={enEdition.niveau}
              onChange={(e) =>
                setEnEdition({ ...enEdition, niveau: e.target.value as NiveauClasse })
              }
            >
              {NIVEAUX.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="edition-filiere">Filière</label>
            <input
              id="edition-filiere"
              value={enEdition.filiere}
              onChange={(e) => setEnEdition({ ...enEdition, filiere: e.target.value })}
              required
            />
          </div>
        </ModaleFormulaire>
      )}
    </div>
  );
}
