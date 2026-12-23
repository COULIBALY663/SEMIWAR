import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { classeApi, eleveApi } from '../../api/api';
import type { Classe, Eleve, NiveauClasse, Parent } from '../../types';
import { ImportElevesExcel } from '../../components/ImportElevesExcel';
import { exporterEleves } from '../../utils/exporterEleves';
import { ActionsLigne } from '../../components/ActionsLigne';
import { ModaleFormulaire } from '../../components/ModaleFormulaire';

const NIVEAUX: NiveauClasse[] = ['BT1', 'BT2', 'BT3'];

const FORM_VIDE = {
  nom: '',
  prenom: '',
  matricule: '',
  dateNaissance: '',
  classeId: '',
  parentNom: '',
  parentPrenom: '',
  parentTelephone: '',
};

const PARENT_VIDE = { nom: '', prenom: '', telephone: '' };

export function ElevesPage() {
  const [eleves, setEleves] = useState<Eleve[]>([]);
  const [classes, setClasses] = useState<Classe[]>([]);
  const [form, setForm] = useState(FORM_VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enEdition, setEnEdition] = useState<Eleve | null>(null);
  const [parentsEleve, setParentsEleve] = useState<{ eleveId: string; parents: Parent[] } | null>(
    null,
  );
  const [nouveauParent, setNouveauParent] = useState(PARENT_VIDE);
  const parentSaisi = Object.values(nouveauParent).some((v) => v !== '');

  const [erreurExport, setErreurExport] = useState(false);
  const [filtreClasseId, setFiltreClasseId] = useState('');
  const [filtreNiveau, setFiltreNiveau] = useState<NiveauClasse | ''>('');
  const [filtreMatricule, setFiltreMatricule] = useState('');

  const charger = () => eleveApi.findAll().then(setEleves);

  useEffect(() => {
    charger();
    classeApi.findAll().then(setClasses);
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    const parentRenseigne = form.parentNom || form.parentPrenom || form.parentTelephone;
    if (parentRenseigne && (!form.parentNom || !form.parentPrenom || !form.parentTelephone)) {
      setErreur('Renseignez nom, prénom ET téléphone du parent, ou laissez les trois vides');
      return;
    }
    try {
      await eleveApi.inscrire({
        nom: form.nom,
        prenom: form.prenom,
        matricule: form.matricule,
        dateNaissance: form.dateNaissance,
        classeId: form.classeId,
        parent: parentRenseigne
          ? { nom: form.parentNom, prenom: form.parentPrenom, telephone: form.parentTelephone }
          : undefined,
      });
      setForm(FORM_VIDE);
      charger();
    } catch {
      setErreur(
        "Impossible d'inscrire l'élève (matricule ou téléphone parent déjà utilisé ?)",
      );
    }
  };

  const classeNom = (classeId: string) =>
    classes.find((c) => c.id === classeId)?.nom ?? '—';

  const classesDuNiveau = useMemo(
    () => (filtreNiveau ? classes.filter((c) => c.niveau === filtreNiveau) : classes),
    [classes, filtreNiveau],
  );

  const elevesFiltres = useMemo(() => {
    const matriculeRecherche = filtreMatricule.trim().toLowerCase();
    return eleves.filter((e) => {
      if (filtreClasseId && e.classeId !== filtreClasseId) return false;
      if (filtreNiveau) {
        const classe = classes.find((c) => c.id === e.classeId);
        if (classe?.niveau !== filtreNiveau) return false;
      }
      if (matriculeRecherche && !e.matricule.toLowerCase().includes(matriculeRecherche)) {
        return false;
      }
      return true;
    });
  }, [eleves, classes, filtreClasseId, filtreNiveau, filtreMatricule]);

  const ouvrirEdition = (eleve: Eleve) => {
    setNouveauParent(PARENT_VIDE);
    setParentsEleve(null);
    setEnEdition(eleve);
    eleveApi
      .parents(eleve.id)
      .then((parents) => setParentsEleve({ eleveId: eleve.id, parents }))
      .catch(() => setParentsEleve(null));
  };

  const exporter = async () => {
    setErreurExport(false);
    const portee = filtreClasseId ? classeNom(filtreClasseId) : filtreNiveau;
    const suffixe = portee ? `-${portee.replace(/[^\p{L}\p{N}]+/gu, '-')}` : '';
    try {
      await exporterEleves(elevesFiltres, classeNom, `liste-eleves${suffixe}.xlsx`);
    } catch {
      setErreurExport(true);
    }
  };

  return (
    <div>
      <h1>Élèves</h1>
      <form className="card" onSubmit={onSubmit}>
        <div className="form-inline">
          <div className="form-row">
            <label>Nom</label>
            <input
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              required
            />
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
            <label>Matricule</label>
            <input
              value={form.matricule}
              onChange={(e) => setForm({ ...form, matricule: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label>Classe</label>
            <select
              value={form.classeId}
              onChange={(e) => setForm({ ...form, classeId: e.target.value })}
              required
            >
              <option value="">-- choisir --</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-inline">
          <div className="form-row">
            <label>Date de naissance</label>
            <input
              type="date"
              value={form.dateNaissance}
              onChange={(e) => setForm({ ...form, dateNaissance: e.target.value })}
              required
            />
          </div>
        </div>
        <div className="form-inline">
          <div className="form-row">
            <label>Nom du parent</label>
            <input
              value={form.parentNom}
              onChange={(e) => setForm({ ...form, parentNom: e.target.value })}
            />
          </div>
          <div className="form-row">
            <label>Prénom du parent</label>
            <input
              value={form.parentPrenom}
              onChange={(e) => setForm({ ...form, parentPrenom: e.target.value })}
            />
          </div>
          <div className="form-row">
            <label>Téléphone du parent (optionnel, ex : 07 07 12 34 56)</label>
            <input
              value={form.parentTelephone}
              onChange={(e) => setForm({ ...form, parentTelephone: e.target.value })}
            />
          </div>
          <button className="btn" type="submit">
            Inscrire
          </button>
        </div>
      </form>
      {erreur && <p className="error-message">{erreur}</p>}

      <ImportElevesExcel classes={classes} onImportTermine={charger} />

      <div className="card">
        <h3>Filtrer</h3>
        <div className="form-inline">
          <div className="form-row">
            <label>Niveau</label>
            <select
              value={filtreNiveau}
              onChange={(e) => {
                setFiltreNiveau(e.target.value as NiveauClasse | '');
                setFiltreClasseId('');
              }}
            >
              <option value="">Tous</option>
              {NIVEAUX.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label>Classe</label>
            <select value={filtreClasseId} onChange={(e) => setFiltreClasseId(e.target.value)}>
              <option value="">Toutes</option>
              {classesDuNiveau.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label>Matricule</label>
            <input
              placeholder="Rechercher un matricule..."
              value={filtreMatricule}
              onChange={(e) => setFiltreMatricule(e.target.value)}
            />
          </div>
          {(filtreClasseId || filtreNiveau || filtreMatricule) && (
            <button
              className="btn secondary"
              type="button"
              onClick={() => {
                setFiltreClasseId('');
                setFiltreNiveau('');
                setFiltreMatricule('');
              }}
            >
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="carte-entete">
          <h3>
            Élèves ({elevesFiltres.length}
            {elevesFiltres.length !== eleves.length ? ` / ${eleves.length}` : ''})
          </h3>
          <button
            className="btn"
            type="button"
            onClick={exporter}
            disabled={elevesFiltres.length === 0}
          >
            Exporter en Excel
          </button>
        </div>
        {erreurExport && <p className="error-message">L'export Excel a échoué. Réessayez.</p>}
        <table>
          <thead>
            <tr>
              <th>Matricule</th>
              <th>Nom</th>
              <th>Prénom</th>
              <th>Date de naissance</th>
              <th>Classe</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {elevesFiltres.map((e) => (
              <tr key={e.id}>
                <td>{e.matricule}</td>
                <td>{e.nom}</td>
                <td>{e.prenom}</td>
                <td>{e.dateNaissance}</td>
                <td>{classeNom(e.classeId)}</td>
                <td>
                  <ActionsLigne
                    cible={`l'élève ${e.prenom} ${e.nom}`}
                    avertissement="Son compte de connexion et ses liens avec ses parents seront aussi supprimés."
                    onModifier={() => ouvrirEdition(e)}
                    onSupprimer={async () => {
                      await eleveApi.remove(e.id);
                      await charger();
                    }}
                  />
                </td>
              </tr>
            ))}
            {elevesFiltres.length === 0 && (
              <tr>
                <td colSpan={6} style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>
                  Aucun élève ne correspond à ces filtres
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {enEdition && (
        <ModaleFormulaire
          titre="Modifier l'élève"
          libelleAction="Enregistrer"
          onFermer={() => setEnEdition(null)}
          onValider={async () => {
            await eleveApi.update(enEdition.id, {
              nom: enEdition.nom,
              prenom: enEdition.prenom,
              matricule: enEdition.matricule,
              dateNaissance: enEdition.dateNaissance,
              classeId: enEdition.classeId,
            });
            if (parentSaisi) await eleveApi.ajouterParent(enEdition.id, nouveauParent);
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
            <label htmlFor="edition-matricule">Matricule</label>
            <input
              id="edition-matricule"
              value={enEdition.matricule}
              onChange={(e) => setEnEdition({ ...enEdition, matricule: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label htmlFor="edition-dateNaissance">Date de naissance</label>
            <input
              id="edition-dateNaissance"
              type="date"
              value={enEdition.dateNaissance}
              onChange={(e) => setEnEdition({ ...enEdition, dateNaissance: e.target.value })}
              required
            />
          </div>
          <div className="form-row">
            <label htmlFor="edition-classe">Classe</label>
            <select
              id="edition-classe"
              value={enEdition.classeId}
              onChange={(e) => setEnEdition({ ...enEdition, classeId: e.target.value })}
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
          <p className="hint-text">
            Le matricule sert à la connexion de l'élève et de ses parents. Un chef ou
            sous-chef qui change de classe perd son poste.
          </p>
          <fieldset className="groupe-champs">
            <legend>Ajouter un parent (facultatif)</legend>
            {parentsEleve?.eleveId === enEdition.id && (
              <p className="hint-text">
                {parentsEleve.parents.length > 0
                  ? `Déjà relié à : ${parentsEleve.parents.map((p) => `${p.prenom} ${p.nom} (${p.telephone})`).join(', ')}.`
                  : "Aucun parent relié : aucun SMS d'absence ne peut être envoyé."}
              </p>
            )}
            <div className="form-row">
              <label htmlFor="nouveau-parent-nom">Nom du parent</label>
              <input
                id="nouveau-parent-nom"
                value={nouveauParent.nom}
                onChange={(e) => setNouveauParent({ ...nouveauParent, nom: e.target.value })}
                required={parentSaisi}
              />
            </div>
            <div className="form-row">
              <label htmlFor="nouveau-parent-prenom">Prénom du parent</label>
              <input
                id="nouveau-parent-prenom"
                value={nouveauParent.prenom}
                onChange={(e) => setNouveauParent({ ...nouveauParent, prenom: e.target.value })}
                required={parentSaisi}
              />
            </div>
            <div className="form-row">
              <label htmlFor="nouveau-parent-telephone">Téléphone du parent</label>
              <input
                id="nouveau-parent-telephone"
                value={nouveauParent.telephone}
                onChange={(e) => setNouveauParent({ ...nouveauParent, telephone: e.target.value })}
                required={parentSaisi}
              />
            </div>
          </fieldset>
        </ModaleFormulaire>
      )}
    </div>
  );
}
