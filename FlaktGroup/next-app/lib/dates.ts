// Dates : l'API échange "YYYY-MM-DD" et "YYYY-MM-DD HH:mm:ss" (format MySQL).

const pad = (n: number) => String(n).padStart(2, '0');

export function parseDate(v: string | null | undefined): Date | null {
  if (!v) return null;
  const s = v.trim();
  if (!s || s.startsWith('0000')) return null;
  const jour = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (jour) return new Date(+jour[1], +jour[2] - 1, +jour[3]);
  const d = new Date(s.replace(' ', 'T'));
  return isNaN(d.getTime()) ? null : d;
}

/** 03/12/2026 */
export function formatJour(v: string | null | undefined): string {
  const d = parseDate(v);
  return d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : '—';
}

/** 03/12/2026 18:05 */
export function formatComplet(v: string | null | undefined): string {
  const d = parseDate(v);
  return d ? `${formatJour(v)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '—';
}

/** "YYYY-MM-DD" (pour <input type="date"> et l'API) */
export function versJourISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD HH:mm:ss" */
export function maintenantSQL(): string {
  const d = new Date();
  return `${versJourISO(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Valeur triable (ms), 0 si absente. */
export function horodatage(v: string | null | undefined): number {
  return parseDate(v)?.getTime() ?? 0;
}
