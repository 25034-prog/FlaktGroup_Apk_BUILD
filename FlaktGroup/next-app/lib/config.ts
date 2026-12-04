// Configuration de la connexion à l'API PHP de l'équipe.
// Modifiable sans toucher au code via un fichier .env.local (voir .env.local.example).
export const config = {
  /** true : données de démo stockées dans le navigateur. false : API PHP réelle. */
  // Par défaut : base de données via l'API du serveur (app/api). NEXT_PUBLIC_USE_MOCK=true pour le mode démo.
  useMock: process.env.NEXT_PUBLIC_USE_MOCK === 'true',
  /** URL du script PHP qui reçoit ?action=... */
  apiUrl: process.env.NEXT_PUBLIC_API_URL || '/api',
  timeoutMs: 10_000,
  /**
   * Si true, l'application appelle ?action=acces automatiquement :
   * création des comptes à COMPTE_CREE, désactivation à EN_SUIVI_MAIL,
   * suppression à FERME. Mettre false si le PHP le fait déjà dans ?action=etape.
   */
  syncAccesAutomatique: true,
  /** true : précharge les 10 dossiers fictifs de lib/mock-data.json. false : l'application démarre vide. */
  donneesDemo: false,
  typesAcces: ['AD', 'MAIL', 'VPN', 'ERP'],
  /**
   * Envoi automatique des identifiants par e-mail (service gratuit EmailJS : https://www.emailjs.com).
   * Collez ici vos 3 valeurs (ou définissez NEXT_PUBLIC_EMAILJS_* dans .env.local).
   * Laissez vide pour désactiver l'envoi automatique.
   */
  emailjs: {
    serviceId: process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID || 'service_nyq09o7',
    templateId: process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID || 'template_jzqvf3a',
    publicKey: process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY || 'HsLCkiY-XLKruF_Js',
  },
};
