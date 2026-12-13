const pad = (n: number) => String(n).padStart(2, '0');

export function fmtDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function fmtDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${fmtDate(iso)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fmtMoney(value?: number): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  return value.toLocaleString('ru-RU') + ' ₽';
}

export function fmtNumber(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString('ru-RU') : '0';
}

export function qty(value: number, unit: string): string {
  const n = Math.abs(value);
  const mod10 = n % 10;
  const mod100 = n % 100;
  const pick = (one: string, few: string, many: string): string => {
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  };

  switch (unit) {
    case 'шт.':
      return `${value} шт.`;
    case 'рулон':
      return `${value} ${pick('рулон', 'рулона', 'рулонов')}`;
    case 'пара':
      return `${value} ${pick('пара', 'пары', 'пар')}`;
    case 'ед.':
      return `${value} ${pick('единица', 'единицы', 'единиц')}`;
    default:
      return unit ? `${value} ${unit}` : String(value);
  }
}
