/**
 * Utilitários puros de data no fuso local (formato YYYY-MM-DD)
 * para garantir agendamentos determinísticos sem deslocamento UTC.
 */
export function getTodayIso(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDaysIso(baseIso: string, days: number): string {
  const date = parseIsoDate(baseIso);
  date.setDate(date.getDate() + days);
  return getTodayIso(date);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso).getTime();
  const to = parseIsoDate(toIso).getTime();
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

export function formatShortDatePt(iso: string): string {
  const date = parseIsoDate(iso);
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function formatRelativeDuePt(nextReviewIso: string, todayIso: string): string {
  const delta = diffDaysIso(todayIso, nextReviewIso);
  if (delta < 0) {
    const overdue = Math.abs(delta);
    return overdue === 1 ? 'Atrasada há 1 dia' : `Atrasada há ${overdue} dias`;
  }
  if (delta === 0) return 'Para hoje';
  if (delta === 1) return 'Amanhã';
  if (delta <= 7) return `Em ${delta} dias`;
  if (delta >= 27 && delta <= 33) return 'Em 1 mês';
  if (delta >= 55 && delta <= 65) return 'Em 2 meses';
  return `Em ${delta} dias`;
}

export function formatIntervalLabel(days: number): string {
  if (days === 1) return '1 dia';
  if (days === 30) return '30 dias (mensal)';
  if (days === 60) return '60 dias (manutenção)';
  return `${days} dias`;
}
