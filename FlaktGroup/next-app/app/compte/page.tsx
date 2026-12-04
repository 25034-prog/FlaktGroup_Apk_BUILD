'use client';

// Gestion du compte : chaque utilisateur (RH, IT, Manager, Employé) peut changer
// son adresse e-mail de connexion et son mot de passe.
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '@/components/AppShell';
import { Chargement } from '@/components/Etats';
import { Icone } from '@/components/Icone';
import { Panneau } from '@/components/Panneau';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { INFO_ROLE_COMPTE, verifierRegleMotDePasse } from '@/lib/auth';

export default function PageCompte() {
  const { utilisateur, pret } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (pret && !utilisateur) router.replace('/');
  }, [pret, utilisateur, router]);

  if (!pret || !utilisateur) return <Chargement />;
  return <Compte />;
}

function ChampMotDePasse({
  label,
  valeur,
  onChange,
  autoComplete,
}: {
  label: string;
  valeur: string;
  onChange: (v: string) => void;
  autoComplete: string;
}) {
  const [voir, setVoir] = useState(false);
  return (
    <label className="champ">
      <span>{label}</span>
      <div className="champ-icone">
        <Icone nom="cadenas" taille={16} />
        <input
          type={voir ? 'text' : 'password'}
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="champ-bouton"
          onClick={() => setVoir((v) => !v)}
          aria-label={voir ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
        >
          <Icone nom={voir ? 'oeilBarre' : 'oeil'} taille={16} />
        </button>
      </div>
    </label>
  );
}

function Compte() {
  const { utilisateur, changerEmail, changerMotDePasse } = useAuth();
  const { afficher } = useToast();

  // --- E-mail
  const [nouvelEmail, setNouvelEmail] = useState('');
  const [mdpEmail, setMdpEmail] = useState('');
  const [erreurEmail, setErreurEmail] = useState<string | null>(null);
  const [envoiEmail, setEnvoiEmail] = useState(false);

  // --- Mot de passe
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreurMdp, setErreurMdp] = useState<string | null>(null);
  const [envoiMdp, setEnvoiMdp] = useState(false);

  if (!utilisateur) return null;

  const soumettreEmail = async (e: FormEvent) => {
    e.preventDefault();
    setErreurEmail(null);
    if (!nouvelEmail.trim() || !mdpEmail) {
      setErreurEmail('Saisissez la nouvelle adresse et votre mot de passe actuel.');
      return;
    }
    setEnvoiEmail(true);
    const msg = await changerEmail(mdpEmail, nouvelEmail);
    setEnvoiEmail(false);
    if (msg) {
      setErreurEmail(msg);
      return;
    }
    setNouvelEmail('');
    setMdpEmail('');
    afficher('Adresse e-mail mise à jour. Utilisez-la pour vos prochaines connexions.', 'succes');
  };

  const soumettreMdp = async (e: FormEvent) => {
    e.preventDefault();
    setErreurMdp(null);
    if (!actuel || !nouveau || !confirmation) {
      setErreurMdp('Remplissez les trois champs.');
      return;
    }
    const regle = verifierRegleMotDePasse(nouveau);
    if (regle) {
      setErreurMdp(regle);
      return;
    }
    if (nouveau !== confirmation) {
      setErreurMdp('La confirmation ne correspond pas au nouveau mot de passe.');
      return;
    }
    setEnvoiMdp(true);
    const msg = await changerMotDePasse(actuel, nouveau);
    setEnvoiMdp(false);
    if (msg) {
      setErreurMdp(msg);
      return;
    }
    setActuel('');
    setNouveau('');
    setConfirmation('');
    afficher('Mot de passe modifié.', 'succes');
  };

  return (
    <AppShell titre="Mon compte" sousTitre="Gérez votre adresse de connexion et votre mot de passe.">
      <div className="compte-grille">
        <Panneau titre="Profil">
          <dl className="infos-liste">
            <div className="infos-ligne">
              <dt>Nom</dt>
              <dd>{utilisateur.nom}</dd>
            </div>
            <div className="infos-ligne">
              <dt>Rôle</dt>
              <dd>{INFO_ROLE_COMPTE[utilisateur.role].libelle}</dd>
            </div>
            <div className="infos-ligne">
              <dt>E-mail de connexion</dt>
              <dd>{utilisateur.email}</dd>
            </div>
            <div className="infos-ligne">
              <dt>Mot de passe</dt>
              <dd>{utilisateur.mdpTemporaire ? 'Temporaire — à changer' : 'Personnel'}</dd>
            </div>
          </dl>
        </Panneau>

        <Panneau titre="Changer le mot de passe">
          <form onSubmit={soumettreMdp} noValidate>
            {utilisateur.mdpTemporaire && (
              <div className="bandeau-info bandeau-info-compact">
                <Icone nom="info" taille={16} />
                <span>Remplacez le mot de passe temporaire reçu des RH.</span>
              </div>
            )}
            <ChampMotDePasse label="Mot de passe actuel" valeur={actuel} onChange={setActuel} autoComplete="current-password" />
            <ChampMotDePasse label="Nouveau mot de passe" valeur={nouveau} onChange={setNouveau} autoComplete="new-password" />
            <ChampMotDePasse
              label="Confirmer le nouveau mot de passe"
              valeur={confirmation}
              onChange={setConfirmation}
              autoComplete="new-password"
            />
            <p className="aide-champ">Au moins 8 caractères, dont une lettre et un chiffre.</p>
            {erreurMdp && (
              <div className="alerte-erreur" role="alert">
                <Icone nom="alerte" taille={16} /> {erreurMdp}
              </div>
            )}
            <div className="formulaire-actions">
              <button type="submit" className="btn btn-primaire" disabled={envoiMdp}>
                {envoiMdp ? <span className="spinner spinner-petit" aria-hidden /> : <Icone nom="cle" taille={16} />}
                Mettre à jour le mot de passe
              </button>
            </div>
          </form>
        </Panneau>

        <Panneau titre="Changer l'adresse e-mail">
          <form onSubmit={soumettreEmail} noValidate>
            <label className="champ">
              <span>Nouvelle adresse e-mail</span>
              <div className="champ-icone">
                <Icone nom="mail" taille={16} />
                <input
                  type="email"
                  value={nouvelEmail}
                  onChange={(e) => setNouvelEmail(e.target.value)}
                  // « off » : le navigateur ne doit pas pré-remplir avec un identifiant enregistré (ex. celui des RH)
                  autoComplete="off"
                  name="nouvel-email"
                  placeholder="nouvelle.adresse@exemple.com"
                />
              </div>
            </label>
            <ChampMotDePasse
              label="Mot de passe actuel (pour confirmer)"
              valeur={mdpEmail}
              onChange={setMdpEmail}
              // « new-password » empêche le navigateur d'insérer un mot de passe enregistré pour ce site
              autoComplete="new-password"
            />
            {erreurEmail && (
              <div className="alerte-erreur" role="alert">
                <Icone nom="alerte" taille={16} /> {erreurEmail}
              </div>
            )}
            <div className="formulaire-actions">
              <button type="submit" className="btn btn-primaire" disabled={envoiEmail}>
                {envoiEmail ? <span className="spinner spinner-petit" aria-hidden /> : <Icone nom="mail" taille={16} />}
                Mettre à jour l&apos;e-mail
              </button>
            </div>
          </form>
        </Panneau>
      </div>
    </AppShell>
  );
}
