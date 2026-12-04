'use client';

// RH : identifiants de connexion de l'employé d'un dossier,
// avec le mot de passe généré à la création du compte (conservé pour les RH).
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { api, versApiError } from '@/lib/api';
import type { IdentifiantsEmploye as Ident } from '@/lib/auth';
import type { Dossier, Role } from '@/lib/types';
import { Icone } from './Icone';

export function IdentifiantsEmploye({ dossier, role }: { dossier: Dossier; role: Role }) {
  const { afficher } = useToast();
  const [ident, setIdent] = useState<Ident | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      setIdent(await api.getIdentifiants(dossier.id, role));
    } catch (e) {
      setErreur(versApiError(e).message);
    }
  }, [dossier.id, role]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) return <p className="muted vide-ligne">{erreur}</p>;
  if (!ident) return <p className="muted vide-ligne">Chargement…</p>;

  const copier = () => {
    const t = `E-mail : ${ident.email}\nMot de passe : ${ident.motDePasse}`;
    navigator.clipboard?.writeText(t).then(
      () => afficher('Identifiants copiés', 'succes'),
      () => afficher('Copie impossible : notez-les manuellement', 'alerte'),
    );
  };

  return (
    <dl className="infos-liste">
      <div className="infos-ligne">
        <dt>E-mail de connexion</dt>
        <dd>{ident.email}</dd>
      </div>
      <div className="infos-ligne">
        <dt>Mot de passe (création)</dt>
        <dd>
          {ident.motDePasse ? (
            <span className="mdp-rh">
              <code>{visible ? ident.motDePasse : '••••••••••'}</code>
              <button
                className="bouton-icone"
                title={visible ? 'Masquer' : 'Afficher'}
                aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                onClick={() => setVisible((v) => !v)}
              >
                <Icone nom={visible ? 'oeilBarre' : 'oeil'} taille={16} />
              </button>
              <button className="bouton-icone" title="Copier" aria-label="Copier les identifiants" onClick={copier}>
                <Icone nom="copier" taille={16} />
              </button>
            </span>
          ) : (
            <span className="muted">Non conservé (compte créé avant cette fonction)</span>
          )}
        </dd>
      </div>
    </dl>
  );
}
