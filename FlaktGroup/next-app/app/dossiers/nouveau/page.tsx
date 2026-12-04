'use client';

// Formulaire RH : nouveau membre (identité, profession, matériels nécessaires pour l'IT).
// À la création, un compte est ouvert pour l'employé : il pourra se connecter à son Espace employé.
import Link from 'next/link';
import { useState, type FormEvent, type ReactElement } from 'react';
import { AppShell } from '@/components/AppShell';
import { EmptyState } from '@/components/Etats';
import { Icone } from '@/components/Icone';
import { RequireRole } from '@/components/RequireRole';
import { useDossiers } from '@/context/DossiersContext';
import { useToast } from '@/context/ToastContext';
import { versApiError } from '@/lib/api';
import type { Identifiants } from '@/lib/auth';
import { versJourISO } from '@/lib/dates';
import { nomComplet } from '@/lib/normalisation';
import { emailAutomatiqueActif, envoyerIdentifiants, lienMailto, type MessageBienvenue } from '@/lib/notification';
import { ROLE_INFO } from '@/lib/referentiel';
import type { Dossier, Role } from '@/lib/types';
import { CREATEUR } from '@/lib/workflow';

export default function PageNouveauMembre() {
  return <RequireRole>{(role) => <Formulaire role={role} />}</RequireRole>;
}

type Champs = 'prenom' | 'nom' | 'email' | 'dateArrivee' | 'poste' | 'materiel';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const VIDE = {
  prenom: '',
  nom: '',
  email: '',
  dateArrivee: '',
  poste: '',
  materiel: '',
};
const RETOUR = { href: '/dossiers', libelle: 'Tous les dossiers' };

function Formulaire({ role }: { role: Role }) {
  const { creer } = useDossiers();
  const { afficher } = useToast();

  const [v, setV] = useState(VIDE);
  const [erreurs, setErreurs] = useState<Partial<Record<Champs, string>>>({});
  const [envoi, setEnvoi] = useState(false);
  const [erreurServeur, setErreurServeur] = useState<string | null>(null);
  const [cree, setCree] = useState<{ dossier: Dossier; identifiants: Identifiants } | null>(null);
  const [etatMail, setEtatMail] = useState<{ statut: 'aucun' | 'envoi' | 'ok' | 'erreur'; message?: string }>({
    statut: 'aucun',
  });

  const messageDe = (c: { dossier: Dossier; identifiants: Identifiants }): MessageBienvenue => ({
    email: c.identifiants.email,
    nom: nomComplet(c.dossier),
    motDePasse: c.identifiants.motDePasse,
    dateArrivee: c.dossier.dateArrivee,
  });

  const envoyerMail = async (c: { dossier: Dossier; identifiants: Identifiants }) => {
    setEtatMail({ statut: 'envoi' });
    const erreur = await envoyerIdentifiants(messageDe(c));
    if (erreur) {
      setEtatMail({ statut: 'erreur', message: erreur });
      afficher("L'e-mail n'a pas pu être envoyé", 'alerte');
    } else {
      setEtatMail({ statut: 'ok' });
      afficher(`Identifiants envoyés à ${c.identifiants.email}`, 'succes');
    }
  };

  const aujourdhui = versJourISO(new Date());
  const maj = (k: Champs) => (e: { target: { value: string } }) => setV((old) => ({ ...old, [k]: e.target.value }));

  if (role !== CREATEUR) {
    return (
      <AppShell titre="Nouveau membre" retour={RETOUR}>
        <div className="panneau">
          <EmptyState
            icone="cadenas"
            titre={`Le rôle ${ROLE_INFO[role].libelle} ne peut pas créer de membre`}
            message="Cette action est réservée aux Ressources humaines."
          />
        </div>
      </AppShell>
    );
  }

  if (cree) {
    return (
      <AppShell titre="Membre créé" retour={RETOUR}>
        <div className="panneau formulaire-panneau succes-creation">
          <span className="succes-icone">
            <Icone nom="check" taille={28} epaisseur={2.4} />
          </span>
          <h2>Dossier créé pour {nomComplet(cree.dossier)}</h2>
          <p className="muted">
            Son espace employé est ouvert. Transmettez-lui ces identifiants : il se connecte avec son adresse
            e-mail et devra choisir son propre mot de passe dans « Mon compte ».
          </p>
          <EtatEnvoi etat={etatMail} email={cree.identifiants.email} />
          <dl className="identifiants">
            <div>
              <dt>Adresse e-mail</dt>
              <dd>{cree.identifiants.email}</dd>
            </div>
            <div>
              <dt>Mot de passe temporaire</dt>
              <dd>{cree.identifiants.motDePasse}</dd>
            </div>
          </dl>
          <div className="succes-actions">
            {emailAutomatiqueActif() ? (
              <button
                className="btn btn-secondaire"
                onClick={() => envoyerMail(cree)}
                disabled={etatMail.statut === 'envoi'}
              >
                <Icone nom="envoi" taille={16} /> {etatMail.statut === 'ok' ? "Renvoyer l'e-mail" : "Envoyer l'e-mail"}
              </button>
            ) : (
              <a className="btn btn-secondaire" href={lienMailto(messageDe(cree))}>
                <Icone nom="mail" taille={16} /> Envoyer par e-mail
              </a>
            )}
            <button
              className="btn btn-secondaire"
              onClick={() => {
                const t = `E-mail : ${cree.identifiants.email}\nMot de passe temporaire : ${cree.identifiants.motDePasse}`;
                navigator.clipboard?.writeText(t).then(
                  () => afficher('Identifiants copiés', 'succes'),
                  () => afficher('Copie impossible : notez-les manuellement', 'alerte'),
                );
              }}
            >
              <Icone nom="copier" taille={16} /> Copier les identifiants
            </button>
            <button
              className="btn btn-secondaire"
              onClick={() => {
                setCree(null);
                setV(VIDE);
                setEtatMail({ statut: 'aucun' });
              }}
            >
              <Icone nom="plus" taille={16} /> Créer un autre membre
            </button>
            <Link href={`/dossier?id=${cree.dossier.id}`} className="btn btn-primaire">
              Ouvrir le dossier <Icone nom="fleche" taille={16} />
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const valider = (): boolean => {
    const err: Partial<Record<Champs, string>> = {};
    if (!v.prenom.trim()) err.prenom = 'Le prénom est obligatoire.';
    if (!v.nom.trim()) err.nom = 'Le nom est obligatoire.';
    if (!v.email.trim()) err.email = "L'email est obligatoire.";
    else if (!EMAIL.test(v.email.trim())) err.email = "Format d'email invalide.";
    if (!v.dateArrivee) err.dateArrivee = "La date d'arrivée est obligatoire.";
    else if (v.dateArrivee < aujourdhui) err.dateArrivee = 'La date ne peut pas être passée.';
    if (!v.poste.trim()) err.poste = 'La profession est obligatoire.';
    if (!v.materiel.trim()) err.materiel = 'Indiquez les matériels nécessaires.';
    setErreurs(err);
    return Object.keys(err).length === 0;
  };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    setErreurServeur(null);
    if (!valider()) return;
    setEnvoi(true);
    try {
      const res = await creer(
        {
          prenom: v.prenom.trim(),
          nom: v.nom.trim(),
          email: v.email.trim().toLowerCase(),
          dateArrivee: v.dateArrivee,
          poste: v.poste.trim(),
          materiel: [v.materiel.trim()],
        },
        role,
      );
      setCree(res);
      if (emailAutomatiqueActif()) envoyerMail(res);
    } catch (err) {
      setErreurServeur(versApiError(err).message);
    } finally {
      setEnvoi(false);
    }
  };

  const champ = (k: Champs, label: string, input: ReactElement) => (
    <label className={`champ${erreurs[k] ? ' champ-erreur' : ''}`}>
      <span>{label}</span>
      {input}
      {erreurs[k] && <small className="erreur-champ">{erreurs[k]}</small>}
    </label>
  );

  return (
    <AppShell
      titre="Nouveau membre"
      sousTitre="Créez le dossier d'arrivée. Un espace employé sera ouvert automatiquement."
      retour={RETOUR}
    >
      <form className="panneau formulaire-panneau" onSubmit={envoyer} noValidate>
        <div className="formulaire-section">
          <h2>Identité</h2>
          <p className="muted petit">Informations transmises à l&apos;IT et au manager.</p>
        </div>
        <div className="grille2">
          {champ('prenom', 'Prénom', <input value={v.prenom} onChange={maj('prenom')} autoComplete="off" />)}
          {champ('nom', 'Nom', <input value={v.nom} onChange={maj('nom')} autoComplete="off" />)}
        </div>
        <div className="grille2">
          {champ(
            'email',
            'Email professionnel',
            <input type="email" value={v.email} onChange={maj('email')} placeholder="prenom.nom@flaktgroup.example" />,
          )}
          {champ(
            'dateArrivee',
            "Date d'arrivée",
            <input type="date" min={aujourdhui} value={v.dateArrivee} onChange={maj('dateArrivee')} />,
          )}
        </div>

        <div className="grille2">
          {champ(
            'poste',
            'Profession',
            <input value={v.poste} onChange={maj('poste')} placeholder="Ex. Technicien de maintenance" autoComplete="off" />,
          )}
          <div />
        </div>
        {champ(
          'materiel',
          'Matériels nécessaires',
          <textarea
            rows={3}
            value={v.materiel}
            onChange={maj('materiel')}
            placeholder="Ex. PC portable, écran, téléphone…"
          />,
        )}

        {erreurServeur && (
          <div className="alerte-erreur" role="alert">
            <Icone nom="alerte" taille={16} /> {erreurServeur}
          </div>
        )}

        <div className="formulaire-pied">
          <Link href="/dossiers" className="btn btn-secondaire">
            Annuler
          </Link>
          <button type="submit" className="btn btn-primaire" disabled={envoi}>
            {envoi ? <span className="spinner spinner-petit" aria-hidden /> : <Icone nom="utilisateurPlus" taille={16} />}
            {envoi ? 'Création…' : 'Créer le membre'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}

function EtatEnvoi({
  etat,
  email,
}: {
  etat: { statut: 'aucun' | 'envoi' | 'ok' | 'erreur'; message?: string };
  email: string;
}) {
  if (etat.statut === 'aucun') {
    return emailAutomatiqueActif() ? null : (
      <div className="etat-mail">
        <Icone nom="info" taille={16} /> Envoi automatique non configuré : utilisez « Envoyer par e-mail ».
      </div>
    );
  }
  if (etat.statut === 'envoi') {
    return (
      <div className="etat-mail">
        <span className="spinner spinner-petit spinner-sombre" aria-hidden /> Envoi de l&apos;e-mail à {email}…
      </div>
    );
  }
  if (etat.statut === 'ok') {
    return (
      <div className="etat-mail etat-mail-ok">
        <Icone nom="check" taille={16} /> E-mail envoyé à <strong>{email}</strong>
      </div>
    );
  }
  return (
    <div className="etat-mail etat-mail-erreur">
      <Icone nom="alerte" taille={16} /> {etat.message}
    </div>
  );
}
