export type Tone = 'ok' | 'warn' | 'danger' | 'neutral' | 'accent' | 'violet';

export function statusTone(status: string): Tone {
  if (status === 'В эксплуатации') return 'ok';
  if (status === 'На складе' || status === 'Резервный комплект') return 'accent';
  if (status === 'Выдано') return 'violet';
  if (status === 'В ремонте' || status === 'Неисправен — диагностика') return 'warn';
  if (status === 'Неисправен — замена' || status === 'Списано') return 'danger';
  return 'neutral';
}

export function severityTone(severity: string): Tone {
  if (severity === 'Критический') return 'danger';
  if (severity === 'Высокий') return 'warn';
  if (severity === 'Средний') return 'accent';
  return 'neutral';
}

export function incidentTone(status: string): Tone {
  if (status === 'Решён' || status === 'Закрыт') return 'ok';
  if (status === 'В работе') return 'accent';
  return 'warn';
}

export function opTone(op: string): Tone {
  if (op === 'УДАЛЕНИЕ') return 'danger';
  if (op === 'ЗАМЕНА' || op === 'ИНЦИДЕНТ') return 'warn';
  if (op === 'ДОБАВЛЕНИЕ') return 'ok';
  if (op === 'ИНВЕНТАРИЗАЦИЯ') return 'accent';
  return 'neutral';
}
