import { useEffect, useState, type FormEvent } from 'react';
import { administrateurApi } from '../../api/api';
import { useAuth } from '../../auth/AuthContext';
import { ModaleFormulaire } from '../../components/ModaleFormulaire';
import type { Administrateur } from '../../types';
import { messageErreur } from '../../utils/messageErreur';

const FORM_VIDE = { email: '', password: '', confirmation: '' };

export function AdministrateursPage() {
  const { user } = useAuth();
  const [admins, setAdmins] = useState<Administrateur[]>([]);
  const [form, setForm] = useState(FORM_VIDE);
  const [erreur, setErreur] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [aChanger, setAChanger] = useState<Administrateur | null>(null);

  const charger = async () => setAdmins(await administrateurApi.findAll());

  useEffect(() => {
    administrateurApi
      .findAll()
      .then(setAdmins)
      .catch(() => setErreur('Impossible de charger les administrateurs'));
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setMessage(null);
    if (form.password !== form.confirmation) {
      setErreur('Les deux mots de passe sont différents');
      return;
    }
    setEnCours(true);
    try {
      const admin = await administrateurApi.create({
        email: form.email,
        password: form.password,
      });
      setForm(FORM_VIDE);
      setMessage(`Le compte ${admin.email} est créé.`);
      await charger();
    } catch (err) {
      setErreur(messageErreur(err, "Impossible de créer l'administrateur"));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div>
      <h1>Administrateurs</h1>
      <p className="hint-text">
        Un administrateur a accès à toute la gestion de l'établissement. Transmettez-lui son
        mot de passe en personne : il ne pourra plus être affiché.
      </p>
      <form className="card form-inline" onSubmit={onSubmit}>
        <div className="form-row">
          <label htmlFor="admin-email">Email</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
        </div>
        <div className="form-row">
          <label htmlFor="admin-password">Mot de passe (8 caractères minimum)</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
        </div>
        <div className="form-row">
          <label htmlFor="admin-confirmation">Confirmer le mot de passe</label>
          <input
            id="admin-confirmation"
            type="password"
            autoComplete="new-password"
            value={form.confirmation}
            onChange={(e) => setForm({ ...form, confirmation: e.target.value })}
            required
          />
        </div>
        <button className="btn" type="submit" disabled={enCours}>
          Créer
        </button>
      </form>
      {erreur && (
        <p className="error-message" role="alert">
          {erreur}
        </p>
      )}
      {message && <p role="status">{message}</p>}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Email</th>
              <th>Créé le</th>
              <th>Statut</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id}>
                <td>
                  {a.email}
                  {a.id === user?.userId && ' (vous)'}
                </td>
                <td>{new Date(a.createdAt).toLocaleDateString('fr-FR')}</td>
                <td>
                  <span className={`badge ${a.actif ? 'valide' : 'absent'}`}>
                    {a.actif ? 'Actif' : 'Désactivé'}
                  </span>
                </td>
                <td>
                  {a.id !== user?.userId && (
                    <div className="actions-ligne">
                      <button
                        className={`btn petit ${a.actif ? 'danger' : 'secondary'}`}
                        type="button"
                        aria-label={`${a.actif ? 'Désactiver' : 'Réactiver'} ${a.email}`}
                        onClick={() => setAChanger(a)}
                      >
                        {a.actif ? 'Désactiver' : 'Réactiver'}
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {aChanger && (
        <ModaleFormulaire
          titre={aChanger.actif ? 'Désactiver le compte' : 'Réactiver le compte'}
          libelleAction={aChanger.actif ? 'Désactiver' : 'Réactiver'}
          danger={aChanger.actif}
          onFermer={() => setAChanger(null)}
          onValider={async () => {
            await administrateurApi.changerStatut(aChanger.id, !aChanger.actif);
            await charger();
          }}
        >
          <p>
            <strong>{aChanger.email}</strong>{' '}
            {aChanger.actif
              ? "perdra immédiatement l'accès à l'administration. Vous pourrez réactiver ce compte."
              : "retrouvera l'accès à l'administration avec son mot de passe actuel."}
          </p>
        </ModaleFormulaire>
      )}
    </div>
  );
}
