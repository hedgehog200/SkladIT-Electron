import { Asset, Consumable, Incident } from './models';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES, STATUSES } from './catalog';
import { ZONE_NAMES } from './zones';

export function validateAsset(f: Partial<Asset>, existing: Asset[], excludeId?: string): string | null {
  const inv = (f.inv ?? '').trim();
  const name = (f.name ?? '').trim();
  const zone = (f.zone ?? '').trim();

  if (inv.length === 0) return 'Не указан инвентарный номер.';
  if (inv.length > 50) return 'Инвентарный номер длиннее 50 символов.';
  if (name.length === 0) return 'Не указано наименование актива.';
  if (name.length > 200) return 'Наименование длиннее 200 символов.';
  if (zone.length === 0) return 'Не указана зона склада.';
  if (!ZONE_NAMES.includes(zone)) return `Зона «${zone}» отсутствует в справочнике зон.`;

  const status = (f.status ?? '').trim();
  if (status.length > 0 && !STATUSES.includes(status)) return 'Недопустимое состояние актива.';

  if (f.cost !== undefined && (!Number.isFinite(f.cost) || f.cost < 0)) {
    return 'Стоимость не может быть отрицательной.';
  }

  const duplicate = existing.some(
    a => a.inv.toLowerCase() === inv.toLowerCase() && (excludeId === undefined || a.id !== excludeId),
  );
  if (duplicate) return `Дубликат инвентарного номера «${inv}».`;

  return null;
}

export function validateConsumable(f: Partial<Consumable>, existing: Consumable[], excludeId?: string): string | null {
  const code = (f.code ?? '').trim();
  const name = (f.name ?? '').trim();

  if (code.length === 0) return 'Не указан код расходного материала.';
  if (code.length > 50) return 'Код длиннее 50 символов.';
  if (name.length === 0) return 'Не указано наименование расходного материала.';
  if (name.length > 200) return 'Наименование длиннее 200 символов.';

  const stock = f.stock ?? 0;
  const min = f.min ?? 0;
  if (!Number.isFinite(stock) || stock < 0) return 'Остаток не может быть отрицательным.';
  if (!Number.isFinite(min) || min < 0) return 'Минимальный запас не может быть отрицательным.';

  const duplicate = existing.some(
    c => c.code.toLowerCase() === code.toLowerCase() && (excludeId === undefined || c.id !== excludeId),
  );
  if (duplicate) return `Дубликат кода «${code}».`;

  return null;
}

export function validateIncident(f: Partial<Incident>): string | null {
  const title = (f.title ?? '').trim();
  if (title.length === 0) return 'Укажите заголовок инцидента.';
  if (title.length > 200) return 'Заголовок длиннее 200 символов.';

  const severity = (f.severity ?? '').trim();
  if (severity.length > 0 && !INCIDENT_SEVERITIES.includes(severity)) return 'Недопустимая срочность.';

  const status = (f.status ?? '').trim();
  if (status.length > 0 && !INCIDENT_STATUSES.includes(status)) return 'Недопустимый статус инцидента.';

  return null;
}
