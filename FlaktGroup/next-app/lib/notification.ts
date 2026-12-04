// Texte de l'e-mail de bienvenue (identifiants de connexion du nouvel employé).
// L'envoi automatique est fait par le serveur (lib/serveur/email.ts, Gmail) ;
// en mode démo, le lien « mailto: » ouvre la messagerie avec ce même texte.
import { formatJour } from './dates';

export interface MessageBienvenue {
  email: string;
  nom: string;
  motDePasse: string;
  dateArrivee: string | null;
  /** Adresse du site, ex. https://flaktgroup.vercel.app/ */
  lien: string;
}

export function texteBienvenue(m: MessageBienvenue): { sujet: string; corps: string } {
  return {
    sujet: 'FläktGroup — vos identifiants pour votre espace employé',
    corps: [
      `Bonjour ${m.nom},`,
      '',
      'Votre dossier d’arrivée chez FläktGroup a été créé par les Ressources humaines.',
      m.dateArrivee ? `Date d’arrivée prévue : ${formatJour(m.dateArrivee)}.` : '',
      '',
      'Vous pouvez suivre la préparation de votre arrivée (matériel, comptes) dans votre espace employé :',
      m.lien,
      '',
      `Adresse e-mail : ${m.email}`,
      `Mot de passe temporaire : ${m.motDePasse}`,
      '',
      'À votre première connexion, choisissez votre propre mot de passe dans « Mon compte ».',
      '',
      'L’équipe Ressources humaines',
    ]
      .filter((l, i, tab) => !(l === '' && tab[i - 1] === ''))
      .join('\n'),
  };
}

/** Adresse du site vue depuis le navigateur. */
export function lienApplication(): string {
  return typeof window === 'undefined' ? '' : `${window.location.origin}/`;
}

/** Ouvre la messagerie de l'utilisateur avec l'e-mail déjà rédigé (solution de secours). */
export function lienMailto(m: MessageBienvenue): string {
  const { sujet, corps } = texteBienvenue(m);
  return `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
}
