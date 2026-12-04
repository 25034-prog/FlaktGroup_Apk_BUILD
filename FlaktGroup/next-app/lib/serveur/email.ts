// Envoi des e-mails par le serveur, depuis une vraie adresse Gmail (SMTP).
// La Gmail doit avoir la validation en deux étapes et un « mot de passe d'application ».
// Variables Vercel : GMAIL_USER (adresse) et GMAIL_APP_PASSWORD (code de 16 lettres).
import { texteBienvenue, type MessageBienvenue } from '../notification';

export interface ResultatEmail {
  envoye: boolean;
  erreur: string | null;
}

const echapper = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function envoyerBienvenue(m: MessageBienvenue): Promise<ResultatEmail> {
  const user = process.env.GMAIL_USER;
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!user || !pass) {
    return { envoye: false, erreur: "Envoi automatique non configuré (GMAIL_USER / GMAIL_APP_PASSWORD absents dans Vercel)." };
  }
  const { sujet, corps } = texteBienvenue(m);
  try {
    const nodemailer = await import('nodemailer');
    const transport = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
    await transport.sendMail({
      from: `"FläktGroup RH" <${user}>`,
      to: m.email,
      subject: sujet,
      text: corps,
      html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6">${echapper(corps).replace(/\n/g, '<br>')}</div>`,
    });
    return { envoye: true, erreur: null };
  } catch (e) {
    console.error('[e-mail]', e);
    const message = e instanceof Error ? e.message : String(e);
    if (/Invalid login|Username and Password not accepted|535/i.test(message)) {
      return { envoye: false, erreur: 'Gmail refuse la connexion : vérifiez GMAIL_USER et le mot de passe d’application.' };
    }
    return { envoye: false, erreur: `Envoi impossible : ${message.slice(0, 160)}` };
  }
}
