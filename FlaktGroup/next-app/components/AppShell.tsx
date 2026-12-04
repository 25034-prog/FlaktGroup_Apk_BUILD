'use client';

// Gabarit commun des pages connectées : menu latéral (navigation + compte), en-tête de page.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { INFO_ROLE_COMPTE } from '@/lib/auth';
import type { IconeNom } from '@/lib/icones';
import { Icone } from './Icone';

interface Props {
  titre: string;
  sousTitre?: ReactNode;
  /** Lien « Retour » affiché au-dessus du titre */
  retour?: { href: string; libelle: string };
  /** Boutons à droite du titre */
  actions?: ReactNode;
  /** Élément affiché avant le titre (ex. avatar) */
  avant?: ReactNode;
  children: ReactNode;
}

interface LienNav {
  href: string;
  libelle: string;
  icone: IconeNom;
}

function initialesDe(nom: string) {
  return (
    nom
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((m) => m.charAt(0).toUpperCase())
      .join('') || '?'
  );
}

/** Action du compte : se déconnecter. */
function useActionsCompte() {
  const { deconnexion } = useAuth();
  const router = useRouter();
  return {
    seDeconnecter: () => {
      deconnexion();
      router.push('/');
    },
  };
}

export function AppShell({ titre, sousTitre, retour, actions, avant, children }: Props) {
  const { utilisateur } = useAuth();
  const pathname = usePathname();
  const compte = useActionsCompte();

  const liens: LienNav[] = [
    ...(utilisateur?.role === 'EMPLOYE'
      ? [{ href: '/espace', libelle: 'Mon espace', icone: 'grille' as IconeNom }]
      : [
          { href: '/dossiers', libelle: 'Dossiers', icone: 'grille' as IconeNom },
          ...(utilisateur?.role === 'RH'
            ? [{ href: '/dossiers/nouveau', libelle: 'Nouveau membre', icone: 'utilisateurPlus' as IconeNom }]
            : []),
        ]),
    { href: '/compte', libelle: 'Mon compte', icone: 'utilisateur' },
  ];

  const chemin = (pathname || '/').replace(/\/+$/, '') || '/';
  const estActif = (href: string) =>
    href === '/dossiers' ? chemin === '/dossiers' || chemin === '/dossier' : chemin.startsWith(href);

  return (
    <div className="shell">
      <aside className="sidebar">
        <Marque />
        <nav className="nav" aria-label="Navigation principale">
          <div className="nav-titre">Navigation</div>
          {liens.map((l) => (
            <Link key={l.href} href={l.href} className={`nav-lien${estActif(l.href) ? ' actif' : ''}`}>
              <Icone nom={l.icone} />
              {l.libelle}
            </Link>
          ))}
        </nav>

        {utilisateur && (
          <div className="sidebar-compte">
            <div className="compte-carte">
              <span className="avatar avatar-petit avatar-sombre">{initialesDe(utilisateur.nom)}</span>
              <span className="compte-texte">
                <strong>{utilisateur.nom}</strong>
                <small>
                  {INFO_ROLE_COMPTE[utilisateur.role].libelle} · {utilisateur.email}
                </small>
              </span>
            </div>
            <button className="nav-lien nav-bouton nav-deconnexion" onClick={compte.seDeconnecter}>
              <Icone nom="deconnexion" />
              Se déconnecter
            </button>
          </div>
        )}
      </aside>

      <div className="principal">
        {/* Barre visible uniquement sur petit écran (le menu latéral est alors masqué) */}
        <header className="topbar">
          <Marque compacte />
          <div className="topbar-espace" />
          <MenuMobile liens={liens} />
        </header>

        {/* Barre du haut : titre de la page et boutons (même teinte que le menu latéral) */}
        <header className="barre-haut">
          <div className="page-entete">
            <div className="page-entete-gauche">
              {avant}
              <div>
                <h1>{titre}</h1>
                {sousTitre && <div className="page-sous-titre">{sousTitre}</div>}
              </div>
            </div>
            {actions && <div className="page-actions">{actions}</div>}
          </div>
        </header>

        <main className="contenu">
          {utilisateur?.mdpTemporaire && chemin !== '/compte' && (
            <div className="bandeau-info" role="status">
              <Icone nom="cadenas" taille={18} />
              <span>Vous utilisez un mot de passe temporaire fourni par les RH. Choisissez votre propre mot de passe.</span>
              <Link href="/compte" className="btn btn-secondaire">
                Changer mon mot de passe
              </Link>
            </div>
          )}
          {retour && (
            <Link href={retour.href} className="retour">
              <Icone nom="chevronGauche" taille={16} />
              {retour.libelle}
            </Link>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

export function Marque({ compacte = false }: { compacte?: boolean }) {
  return (
    <div className="marque">
      <span className="marque-logo">
        <Icone nom="vent" taille={20} epaisseur={2} />
      </span>
      <span className={`marque-texte${compacte ? ' marque-texte-compacte' : ''}`}>
        <strong>FläktGroup</strong>
        {!compacte && <small>Jour 1 → Dernier jour</small>}
      </span>
    </div>
  );
}

/** Menu déroulant pour petit écran : navigation + compte. */
function MenuMobile({ liens }: { liens: LienNav[] }) {
  const { utilisateur } = useAuth();
  const compte = useActionsCompte();
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const fermer = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false);
    };
    document.addEventListener('mousedown', fermer);
    return () => document.removeEventListener('mousedown', fermer);
  }, [ouvert]);

  if (!utilisateur) return null;

  return (
    <div className="menu-utilisateur" ref={ref}>
      <button className="utilisateur-bouton" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert}>
        <span className="avatar avatar-petit">{initialesDe(utilisateur.nom)}</span>
        <Icone nom="chevronBas" taille={16} />
      </button>
      {ouvert && (
        <div className="menu" role="menu">
          <div className="menu-entete">
            <strong>{utilisateur.nom}</strong>
            <small>
              {INFO_ROLE_COMPTE[utilisateur.role].libelle} · {utilisateur.email}
            </small>
          </div>
          {liens.map((l) => (
            <Link key={l.href} href={l.href} className="menu-item" onClick={() => setOuvert(false)}>
              <Icone nom={l.icone} taille={16} />
              {l.libelle}
            </Link>
          ))}
          <button role="menuitem" className="menu-item menu-item-danger" onClick={compte.seDeconnecter}>
            <Icone nom="deconnexion" taille={16} />
            Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}
