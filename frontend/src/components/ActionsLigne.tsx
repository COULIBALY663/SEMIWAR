import { useState } from 'react';
import { Icon } from './Icon';
import { ModaleFormulaire } from './ModaleFormulaire';

interface Props {
  /** Ce qui est visé, ex. « l'élève Awa Koné ». */
  cible: string;
  /** Conséquence à signaler avant la suppression. */
  avertissement?: string;
  onModifier: () => void;
  onSupprimer: () => Promise<unknown>;
}

/** Boutons Modifier / Supprimer d'une ligne de tableau, avec confirmation. */
export function ActionsLigne({ cible, avertissement, onModifier, onSupprimer }: Props) {
  const [confirmation, setConfirmation] = useState(false);

  return (
    <div className="actions-ligne">
      <button
        className="btn petit icone"
        type="button"
        aria-label={`Modifier ${cible}`}
        title="Modifier"
        onClick={onModifier}
      >
        <Icon name="crayon" size={16} />
      </button>
      <button
        className="btn danger petit icone"
        type="button"
        aria-label={`Supprimer ${cible}`}
        title="Supprimer"
        onClick={() => setConfirmation(true)}
      >
        <Icon name="corbeille" size={16} />
      </button>
      {confirmation && (
        <ModaleFormulaire
          titre="Confirmer la suppression"
          libelleAction="Supprimer"
          danger
          onFermer={() => setConfirmation(false)}
          onValider={onSupprimer}
        >
          <p>
            Supprimer définitivement <strong>{cible}</strong> ?
          </p>
          {avertissement && <p className="hint-text">{avertissement}</p>}
        </ModaleFormulaire>
      )}
    </div>
  );
}
