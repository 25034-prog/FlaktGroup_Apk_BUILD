'use client';

// Page de connexion : un cadre centré. RH, IT et Manager arrivent sur les dossiers ;
// un employé arrive sur son espace.
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Icone } from '@/components/Icone';
import { useAuth } from '@/context/AuthContext';

export default function Connexion() {
  const { utilisateur, pret, connexion } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [voir, setVoir] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    if (pret && utilisateur) router.replace(utilisateur.role === 'EMPLOYE' ? '/espace' : '/dossiers');
  }, [pret, utilisateur, router]);

  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    const msg = await connexion(email, motDePasse);
    setEnvoi(false);
    if (msg) setErreur(msg);
  };

  return (
    <main className="connexion-page">
      <form className="connexion-carte" onSubmit={soumettre} noValidate>
        <div className="connexion-logo">
          <span className="mot-marque">FläktGroup</span>
          <small>Jour 1 → Dernier jour</small>
        </div>

        <h2>Connexion</h2>
        <p className="muted">Accédez à votre espace avec votre adresse e-mail et votre mot de passe.</p>

        <label className="champ">
          <span>Adresse e-mail</span>
          <div className="champ-icone">
            <Icone nom="mail" taille={16} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="nom@supnum.mr"
              autoFocus
            />
          </div>
        </label>

        <label className="champ">
          <span>Mot de passe</span>
          <div className="champ-icone">
            <Icone nom="cadenas" taille={16} />
            <input
              type={voir ? 'text' : 'password'}
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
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

        {erreur && (
          <div className="alerte-erreur" role="alert">
            <Icone nom="alerte" taille={16} />
            {erreur}
          </div>
        )}

        <button type="submit" className="btn btn-primaire btn-large" disabled={envoi || !pret}>
          {envoi ? <span className="spinner spinner-petit" aria-hidden /> : <Icone nom="connexion" taille={18} />}
          {envoi ? 'Connexion…' : 'Se connecter'}
        </button>
        <p className="connexion-aide">Identifiants oubliés ? Contactez le service RH.</p>
      </form>
    </main>
  );
}
