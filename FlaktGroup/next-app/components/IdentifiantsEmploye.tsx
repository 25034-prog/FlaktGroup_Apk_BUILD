'use client';

// RH : identifiants de connexion de l'employé d'un dossier.
// Le mot de passe temporaire généré à la création reste visible ici tant que l'employé ne l'a pas changé.
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/context/ToastContext';
import { api, versApiError } from '@/lib/api';
import type { IdentifiantsEmploye as Ident } from '@/lib/auth';
import type { Dossier, Role } from '@/lib/types';
import { ConfirmDialog } from './ConfirmDialog';
import { Icone } from './Icone';

export function IdentifiantsEmploye({ dossier, role }: { dossier: Dossier; role: Role }) {
  const { afficher } = useToast();
  const [ident, setIdent] = useState<Ident | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [confirmer, setConfirmer] = useState(false);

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
    const t = `E-mail : ${ident.email}\nMot de passe temporaire : ${ident.motDePasse}`;
    navigator.clipboard?.writeText(t).then(
      () => afficher('Identifiants copiés', 'succes'),
      () => afficher('Copie impossible : notez-les manuellement', 'alerte'),
    );
  };

  return (
    <>
      <dl className="infos-liste">
        <div className="infos-ligne">
          <dt>E-mail de connexion</dt>
          <dd>{ident.email}</dd>
        </div>
        <div className="infos-ligne">
          <dt>Mot de passe</dt>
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
            ) : ident.temporaire ? (
              <span className="muted">Non conservé (compte créé avant cette fonction)</span>
            ) : (
              <span className="muted">Choisi par l&apos;employé (non visible)</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="muted petit">
        {ident.motDePasse
          ? "Mot de passe temporaire généré par les RH. Il disparaît d'ici dès que l'employé choisit le sien."
          : ident.temporaire
            ? 'Cliquez sur « Générer un nouveau mot de passe » : il sera ensuite conservé et affiché ici.'
            : 'En cas de perte, générez un nouveau mot de passe temporaire à lui transmettre.'}
      </p>
      <button className="btn btn-secondaire" onClick={() => setConfirmer(true)}>
        <Icone nom="cle" taille={16} /> Générer un nouveau mot de passe
      </button>
      {confirmer && (
        <ConfirmDialog
          icone="cle"
          titre="Nouveau mot de passe temporaire ?"
          message={<p>L&apos;ancien mot de passe de {ident.email} ne fonctionnera plus.</p>}
          libelleConfirmer="Générer"
          onAnnuler={() => setConfirmer(false)}
          onConfirmer={async () => {
            try {
              setIdent(await api.reinitialiserMdp(dossier.id, role));
              setVisible(true);
              afficher('Nouveau mot de passe temporaire généré', 'succes');
            } catch (e) {
              afficher(versApiError(e).message, 'erreur');
            } finally {
              setConfirmer(false);
            }
          }}
        />
      )}
    </>
  );
}
