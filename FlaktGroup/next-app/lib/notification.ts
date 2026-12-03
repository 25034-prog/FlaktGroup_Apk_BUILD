// Notification par e-mail du nouvel employé (identifiants de connexion).
// Envoi automatique via EmailJS si configuré dans lib/config.ts ; sinon lien « mailto: ».
import { config } from './config';
import { formatJour } from './dates';

export interface MessageBienvenue {
  email: string;
  nom: string;
  motDePasse: string;
  dateArrivee: string | null;
}

export const emailAutomatiqueActif = () =>
  Boolean(config.emailjs.serviceId && config.emailjs.templateId && config.emailjs.publicKey);

function lienApplication(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH || ''}/`;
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
      lienApplication(),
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

/** Ouvre la messagerie de l'utilisateur avec l'e-mail déjà rédigé. */
export function lienMailto(m: MessageBienvenue): string {
  const { sujet, corps } = texteBienvenue(m);
  return `mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`;
}

/** Envoie l'e-mail via EmailJS. Renvoie null si l'envoi a réussi, sinon un message d'erreur. */
export async function envoyerIdentifiants(m: MessageBienvenue): Promise<string | null> {
  if (!emailAutomatiqueActif()) return "L'envoi automatique n'est pas configuré.";
  const { sujet, corps } = texteBienvenue(m);
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: config.emailjs.serviceId,
        template_id: config.emailjs.templateId,
        user_id: config.emailjs.publicKey,
        template_params: {
          to_email: m.email,
          to_name: m.nom,
          subject: sujet,
          message: corps,
          // même texte en HTML (retours à la ligne conservés) : à utiliser avec {{{message_html}}}
          message_html: corps
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\n/g, '<br>'),
          from_name: 'FläktGroup RH',
          email: m.email,
          mot_de_passe: m.motDePasse,
          date_arrivee: m.dateArrivee ? formatJour(m.dateArrivee) : '',
          lien: lienApplication(),
        },
      }),
    });
    if (res.ok) return null;
    const detail = (await res.text()).slice(0, 200);
    return `Envoi refusé par EmailJS (${res.status}) : ${detail}`;
  } catch {
    return 'Envoi impossible : vérifiez la connexion Internet.';
  }
}
