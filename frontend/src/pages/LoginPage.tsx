import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/api';
import { useAuth } from '../auth/AuthContext';
import { messageErreur } from '../utils/messageErreur';
import { ThemeToggle } from '../theme/ThemeToggle';

type Profil = 'ELEVE' | 'CHEF' | 'PARENT';
/** Le parent s'identifie, puis choisit son code (1re fois) ou le saisit. */
type EtapeParent = 'IDENTITE' | 'CHOISIR_CODE' | 'SAISIR_CODE';

const PROFILS: { id: Profil; titre: string; description: string }[] = [
  {
    id: 'ELEVE',
    titre: 'Je suis élève',
    description: 'Connexion avec votre matricule.',
  },
  {
    id: 'CHEF',
    titre: 'Je suis chef ou sous-chef de classe',
    description:
      "Connexion avec votre matricule et le code à 4 chiffres donné par l'administration.",
  },
  {
    id: 'PARENT',
    titre: 'Je suis parent',
    description:
      'Connexion avec votre nom de famille, votre téléphone et votre code à 4 chiffres.',
  },
];

export function LoginPage() {
  const { loginEleve, loginChef, loginParent } = useAuth();
  const navigate = useNavigate();
  const [profil, setProfil] = useState<Profil | null>(null);

  const [matricule, setMatricule] = useState('');
  const [motDePasse, setMotDePasse] = useState('');

  const [etapeParent, setEtapeParent] = useState<EtapeParent>('IDENTITE');
  const [nom, setNom] = useState('');
  const [telephone, setTelephone] = useState('');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const revenir = () => {
    setProfil(null);
    setErreur(null);
    allerEtapeParent('IDENTITE');
  };

  const allerEtapeParent = (etape: EtapeParent) => {
    setEtapeParent(etape);
    setCode('');
    setConfirmation('');
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (etapeParent === 'CHOISIR_CODE' && code !== confirmation) {
      setErreur('Les deux codes ne sont pas identiques');
      return;
    }
    setEnCours(true);
    try {
      if (profil === 'PARENT') {
        const identite = { telephone: telephone.trim(), nom: nom.trim() };
        if (etapeParent === 'IDENTITE') {
          const { codeDefini } = await authApi.verifierParent(
            identite.telephone,
            identite.nom,
          );
          allerEtapeParent(codeDefini ? 'SAISIR_CODE' : 'CHOISIR_CODE');
          return;
        }
        await loginParent({ ...identite, code }, etapeParent === 'CHOISIR_CODE');
      } else if (profil === 'CHEF') {
        await loginChef(matricule.trim(), motDePasse.trim());
      } else {
        await loginEleve(matricule.trim());
      }
      navigate('/');
    } catch (err) {
      setErreur(
        messageErreur(
          err,
          profil === 'CHEF'
            ? 'Matricule ou code incorrect'
            : profil === 'ELEVE'
              ? 'Matricule introuvable'
              : etapeParent === 'IDENTITE'
                ? "Aucun parent trouvé avec ce nom et ce téléphone. Vérifiez-les ou contactez l'administration."
                : 'Code incorrect',
        ),
      );
    } finally {
      setEnCours(false);
    }
  };

  const profilChoisi = PROFILS.find((p) => p.id === profil);

  return (
    <div className="login-shell">
      <div className="login-brand-panel">
        <div className="login-brand-mark">
          <img src="/logo.jpg" alt="EPT SEWIMAR" className="logo-img" />
          Appel SEWIMAR
        </div>
        <h1>Le suivi de présence, simplifié pour toute l'école</h1>
        <p>
          Appels de classe, notification SMS des parents et suivi des absences
          en temps réel — pour les délégués, les élèves et les familles.
        </p>
      </div>

      <div className="login-form-panel">
        <div className="login-panel-top">
          <ThemeToggle />
        </div>
        {!profil && (
          <div className="card login-card">
            <h2>Connexion</h2>
            <p className="login-subtitle">Qui êtes-vous ?</p>

            <div className="profil-cards">
              {PROFILS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="profil-card"
                  onClick={() => setProfil(p.id)}
                >
                  <strong>{p.titre}</strong>
                  <span>{p.description}</span>
                </button>
              ))}
            </div>

            <p className="login-admin-link">
              Vous êtes administrateur ?{' '}
              <Link to="/administrateur">Connexion administrateur</Link>
            </p>
          </div>
        )}

        {profil && (
          <form className="card login-card" onSubmit={onSubmit}>
            <button type="button" className="profil-back" onClick={revenir}>
              ← Changer de profil
            </button>
            <h2>{profilChoisi?.titre}</h2>
            <p className="login-subtitle">{profilChoisi?.description}</p>

            {profil === 'CHEF' && (
              <>
                <div className="form-row">
                  <label htmlFor="matriculeChef">Matricule</label>
                  <input
                    id="matriculeChef"
                    value={matricule}
                    onChange={(e) => setMatricule(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="form-row">
                  <label htmlFor="motDePasse">Code à 4 chiffres</label>
                  <input
                    id="motDePasse"
                    type="password"
                    inputMode="numeric"
                    value={motDePasse}
                    onChange={(e) => setMotDePasse(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {profil === 'PARENT' && etapeParent === 'IDENTITE' && (
              <>
                <div className="form-row">
                  <label htmlFor="nomParent">Votre nom de famille</label>
                  <input
                    id="nomParent"
                    autoComplete="family-name"
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="form-row">
                  <label htmlFor="telephoneParent">
                    Votre téléphone (celui donné à l'école)
                  </label>
                  <input
                    id="telephoneParent"
                    type="tel"
                    autoComplete="tel"
                    value={telephone}
                    onChange={(e) => setTelephone(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            {profil === 'PARENT' && etapeParent !== 'IDENTITE' && (
              <>
                {etapeParent === 'CHOISIR_CODE' && (
                  <p className="hint-text">
                    Première connexion : choisissez un code à 4 chiffres et
                    retenez-le, il vous sera demandé à chaque connexion.
                  </p>
                )}
                <div className="form-row">
                  <label htmlFor="codeParent">
                    {etapeParent === 'CHOISIR_CODE'
                      ? 'Choisissez votre code'
                      : 'Votre code à 4 chiffres'}
                  </label>
                  <input
                    key={etapeParent}
                    id="codeParent"
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    title="4 chiffres"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                {etapeParent === 'CHOISIR_CODE' && (
                  <div className="form-row">
                    <label htmlFor="confirmationCode">Confirmez votre code</label>
                    <input
                      id="confirmationCode"
                      type="password"
                      inputMode="numeric"
                      pattern="[0-9]{4}"
                      maxLength={4}
                      title="4 chiffres"
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                      required
                    />
                  </div>
                )}
                {etapeParent === 'SAISIR_CODE' && (
                  <p className="hint-text">
                    Code oublié ? Demandez à l'administration de le réinitialiser.
                  </p>
                )}
              </>
            )}

            {profil === 'ELEVE' && (
              <div className="form-row">
                <label htmlFor="matricule">Matricule</label>
                <input
                  id="matricule"
                  value={matricule}
                  onChange={(e) => setMatricule(e.target.value)}
                  required
                  autoFocus
                />
              </div>
            )}

            {erreur && <p className="error-message">{erreur}</p>}
            <button className="btn" type="submit" disabled={enCours}>
              {enCours
                ? 'Connexion...'
                : profil === 'PARENT' && etapeParent === 'IDENTITE'
                  ? 'Continuer'
                  : 'Se connecter'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
