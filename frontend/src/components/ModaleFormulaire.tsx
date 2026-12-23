import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { messageErreur } from '../utils/messageErreur';

interface Props {
  titre: string;
  libelleAction: string;
  danger?: boolean;
  onFermer: () => void;
  /** La fenêtre se ferme si l'action réussit, sinon l'erreur y est affichée. */
  onValider: () => Promise<unknown>;
  children: ReactNode;
}

export function ModaleFormulaire({
  titre,
  libelleAction,
  danger = false,
  onFermer,
  onValider,
  children,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titreId = useId();
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setEnCours(true);
    try {
      await onValider();
    } catch (err) {
      setErreur(messageErreur(err, "L'opération a échoué. Réessayez."));
      setEnCours(false);
      return;
    }
    onFermer();
  };

  return (
    <dialog
      ref={ref}
      className="modale"
      aria-labelledby={titreId}
      onCancel={(e) => {
        e.preventDefault();
        if (!enCours) onFermer();
      }}
    >
      <form onSubmit={onSubmit}>
        <h3 id={titreId}>{titre}</h3>
        {children}
        {erreur && (
          <p className="error-message" role="alert">
            {erreur}
          </p>
        )}
        <div className="modale-actions">
          <button className="btn secondary" type="button" onClick={onFermer} disabled={enCours}>
            Annuler
          </button>
          <button className={danger ? 'btn danger' : 'btn'} type="submit" disabled={enCours}>
            {enCours ? 'Patientez…' : libelleAction}
          </button>
        </div>
      </form>
    </dialog>
  );
}
