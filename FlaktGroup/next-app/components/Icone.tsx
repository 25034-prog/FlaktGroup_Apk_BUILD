import { ICONES, type IconeNom } from '@/lib/icones';

export function Icone({
  nom,
  taille = 18,
  epaisseur = 1.8,
  className,
}: {
  nom: IconeNom;
  taille?: number;
  epaisseur?: number;
  className?: string;
}) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {ICONES[nom].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
