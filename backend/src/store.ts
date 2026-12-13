import {
  Asset,
  CheckFinding,
  Consumable,
  Computed,
  HistoryEntry,
  Incident,
  OpResult,
  StateView,
} from './models';
import { ASSET_CATS, CONSUMABLE_CATS, INCIDENT_STATUSES, STATUSES } from './catalog';
import { ZONES, ZONE_GROUPS, ZONE_NAMES } from './zones';
import { validateAsset, validateConsumable, validateIncident } from './validation';
import { buildSeed } from './seed';
import { qty } from './text';
import * as fs from 'fs';
import * as path from 'path';

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const optStr = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim().length > 0 ? v : undefined;
const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export class Store {
  private readonly filePath: string;
  private assets: Asset[] = [];
  private consumables: Consumable[] = [];
  private incidents: Incident[] = [];
  private history: HistoryEntry[] = [];

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'sklad.json');
    this.load();
  }

  public getDataFile(): string {
    return this.filePath;
  }

  /* ------------------------------------------------------------ persistence */

  private load(): void {
    if (!fs.existsSync(this.filePath)) {
      this.reset();
      return;
    }
    try {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const doc = JSON.parse(raw) as Record<string, unknown>;
      this.assets = arr(doc.assets)
        .map(v => this.normalizeAsset(v))
        .filter((a): a is Asset => a !== null);
      this.consumables = arr(doc.consumables)
        .map(v => this.normalizeConsumable(v))
        .filter((c): c is Consumable => c !== null);
      this.incidents = arr(doc.incidents)
        .map(v => this.normalizeIncident(v))
        .filter((i): i is Incident => i !== null);
      this.history = arr(doc.history)
        .map(v => this.normalizeHistory(v))
        .filter((h): h is HistoryEntry => h !== null);
    } catch {
      // Повреждённый файл не должен ронять приложение — восстанавливаем сид.
      this.reset();
    }
  }

  private save(): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const data = JSON.stringify(
      {
        schema: 1,
        savedAt: now(),
        assets: this.assets,
        consumables: this.consumables,
        incidents: this.incidents,
        history: this.history,
      },
      null,
      2,
    );

    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, data, 'utf-8');
    if (fs.existsSync(this.filePath)) {
      try {
        fs.copyFileSync(this.filePath, `${this.filePath}.bak`);
      } catch {
        /* резервная копия не критична */
      }
    }
    fs.renameSync(tmp, this.filePath);
  }

  private reset(): void {
    const seed = buildSeed();
    this.assets = seed.assets;
    this.consumables = seed.consumables;
    this.incidents = seed.incidents;
    this.history = seed.history;
    this.save();
  }

  /* -------------------------------------------------------------- normalize */

  private normalizeAsset(v: unknown): Asset | null {
    if (!v || typeof v !== 'object') return null;
    const r = v as Record<string, unknown>;
    const inv = str(r.inv).trim();
    const name = str(r.name).trim();
    if (!inv || !name) return null;
    return {
      id: str(r.id) || uid(),
      inv,
      name,
      cat: str(r.cat),
      type: str(r.type),
      manuf: str(r.manuf),
      model: str(r.model),
      serial: str(r.serial),
      assignee: str(r.assignee, 'Не указано'),
      department: str(r.department, 'Склад «Смешнявки»'),
      zone: str(r.zone),
      status: str(r.status, 'В эксплуатации'),
      cost: num(r.cost),
      acq: optStr(r.acq),
      lastInv: optStr(r.lastInv),
      note: str(r.note),
      createdAt: str(r.createdAt) || now(),
    };
  }

  private normalizeConsumable(v: unknown): Consumable | null {
    if (!v || typeof v !== 'object') return null;
    const r = v as Record<string, unknown>;
    const code = str(r.code).trim();
    const name = str(r.name).trim();
    if (!code || !name) return null;
    return {
      id: str(r.id) || uid(),
      code,
      name,
      cat: str(r.cat),
      unit: str(r.unit, 'шт.'),
      stock: num(r.stock) ?? 0,
      min: num(r.min) ?? 0,
      lastInv: optStr(r.lastInv),
      assignee: str(r.assignee, 'Не указано'),
      location: str(r.location),
      note: str(r.note),
      createdAt: str(r.createdAt) || now(),
    };
  }

  private normalizeIncident(v: unknown): Incident | null {
    if (!v || typeof v !== 'object') return null;
    const r = v as Record<string, unknown>;
    const title = str(r.title).trim();
    if (!title) return null;
    return {
      id: str(r.id) || `INC-${uid().toUpperCase()}`,
      title,
      severity: str(r.severity, 'Средний'),
      status: str(r.status, 'Открыт'),
      related: str(r.related),
      action: str(r.action),
      user: str(r.user, 'ИТ-отдел'),
      createdAt: str(r.createdAt) || now(),
      updatedAt: str(r.updatedAt) || now(),
    };
  }

  private normalizeHistory(v: unknown): HistoryEntry | null {
    if (!v || typeof v !== 'object') return null;
    const r = v as Record<string, unknown>;
    const op = str(r.op).trim();
    if (!op) return null;
    return {
      id: str(r.id) || uid(),
      at: str(r.at) || now(),
      op,
      inv: str(r.inv),
      name: str(r.name),
      prev: str(r.prev),
      user: str(r.user, 'Оператор'),
      comment: str(r.comment),
    };
  }

  /* ------------------------------------------------------------------ state */

  public getState(): StateView {
    const faultyList = this.assets.filter(a => a.status.startsWith('Неисправен'));
    const purchaseList = this.consumables.filter(c => c.stock <= c.min);
    const computed: Computed = {
      totalEq: this.assets.length,
      faulty: faultyList.length,
      criticalIncidents: this.incidents.filter(
        i => i.severity === 'Критический' && i.status !== 'Решён' && i.status !== 'Закрыт',
      ).length,
      purchaseCount: purchaseList.length,
      purchaseUnits: purchaseList.reduce((sum, c) => sum + Math.max(0, c.min + 1 - c.stock), 0),
      consItems: this.consumables.length,
      consUnits: this.consumables.reduce((sum, c) => sum + c.stock, 0),
      historyCount: this.history.length,
      faultyList,
      purchaseList,
    };

    return {
      assets: this.assets,
      consumables: this.consumables,
      incidents: this.incidents,
      history: this.history,
      zones: ZONES,
      statuses: STATUSES,
      assetCats: ASSET_CATS,
      conCats: CONSUMABLE_CATS,
      zoneGroups: ZONE_GROUPS,
      computed,
    };
  }

  public check(): CheckFinding[] {
    const findings: CheckFinding[] = [];
    const invSeen = new Set<string>();

    for (const a of this.assets) {
      const key = a.inv.toLowerCase();
      if (invSeen.has(key)) findings.push({ level: 'error', text: `Дубликат инвентарного номера «${a.inv}».` });
      invSeen.add(key);

      if (!ZONE_NAMES.includes(a.zone)) {
        findings.push({ level: 'error', text: `Актив ${a.inv}: зона «${a.zone}» отсутствует в справочнике.` });
      }
      if (!STATUSES.includes(a.status)) {
        findings.push({ level: 'error', text: `Актив ${a.inv}: недопустимое состояние «${a.status}».` });
      }
      if (a.cost !== undefined && a.cost < 0) {
        findings.push({ level: 'error', text: `Актив ${a.inv}: отрицательная стоимость.` });
      }
      if (a.status === 'Неисправен — замена') {
        findings.push({ level: 'warn', text: `Актив ${a.inv} «${a.name}» помечен «Неисправен — замена», требуется закупка.` });
      }
      if (!a.assignee || a.assignee === 'Не указано') {
        findings.push({ level: 'warn', text: `Актив ${a.inv}: не указан ответственный.` });
      }
    }

    const codeSeen = new Set<string>();
    for (const c of this.consumables) {
      const key = c.code.toLowerCase();
      if (codeSeen.has(key)) findings.push({ level: 'error', text: `Дубликат кода расходника «${c.code}».` });
      codeSeen.add(key);

      if (c.stock < 0 || c.min < 0) {
        findings.push({ level: 'error', text: `Расходник ${c.code}: отрицательные значения остатка или минимума.` });
      }
      if (c.stock <= c.min) {
        findings.push({
          level: 'warn',
          text: `Расходник ${c.code} «${c.name}»: остаток ${c.stock} ≤ минимума ${c.min}, к закупке ${qty(c.min + 1 - c.stock, c.unit)}.`,
        });
      }
    }

    for (const inc of this.incidents) {
      const refs = inc.related
        .split(/[,;]/)
        .map(s => s.trim())
        .filter(Boolean);
      for (const ref of refs) {
        if (ref.toUpperCase().startsWith('INC-')) continue;
        if (!invSeen.has(ref.toLowerCase())) {
          findings.push({ level: 'warn', text: `Инцидент ${inc.id}: связанный актив «${ref}» не найден в реестре.` });
        }
      }
      if (inc.severity === 'Критический' && inc.status !== 'Решён' && inc.status !== 'Закрыт') {
        findings.push({ level: 'error', text: `Инцидент ${inc.id} «${inc.title}» критический и не закрыт.` });
      }
    }

    return findings;
  }

  /* --------------------------------------------------------------- commands */

  public dispatch(op: string, payload: unknown = {}): OpResult {
    const p = (payload ?? {}) as Record<string, any>;
    try {
      switch (op) {
        case 'seed':
          this.reset();
          break;
        case 'addAsset':
          this.addAsset(p);
          break;
        case 'updateAsset':
          this.updateAsset(p);
          break;
        case 'deleteAsset':
          this.deleteAsset(p);
          break;
        case 'addConsumable':
          this.addConsumable(p);
          break;
        case 'updateConsumable':
          this.updateConsumable(p);
          break;
        case 'inventory':
          this.inventory(p);
          break;
        case 'addIncident':
          this.addIncident(p);
          break;
        case 'updateIncident':
          this.updateIncident(p);
          break;
        case 'resolveIncident':
          this.resolveIncident(p);
          break;
        default:
          return { ok: false, error: `Неизвестная операция: ${op}` };
      }
      this.save();
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  /* ----------------------------------------------------------------- assets */

  private addAsset(p: Record<string, any>): void {
    const fields = this.assetFields(p);
    const err = validateAsset(fields, this.assets);
    if (err) throw new Error(err);

    const asset: Asset = {
      id: uid(),
      inv: fields.inv!.trim(),
      name: fields.name!.trim(),
      cat: (fields.cat ?? '').trim(),
      type: (fields.type ?? '').trim(),
      manuf: (fields.manuf ?? '').trim(),
      model: (fields.model ?? '').trim(),
      serial: (fields.serial ?? '').trim(),
      assignee: (fields.assignee ?? 'Не указано').trim(),
      department: (fields.department ?? 'Склад «Смешнявки»').trim(),
      zone: fields.zone!.trim(),
      status: (fields.status ?? 'В эксплуатации').trim(),
      cost: fields.cost,
      acq: fields.acq,
      lastInv: fields.lastInv,
      note: (fields.note ?? '').trim(),
      createdAt: now(),
    };
    this.assets.push(asset);
    this.pushHistory('ДОБАВЛЕНИЕ', asset.inv, asset.name, '—', this.user(p), 'Актив добавлен в реестр.');
  }

  private updateAsset(p: Record<string, any>): void {
    const asset = this.assets.find(a => a.id === p.id);
    if (!asset) throw new Error('Актив не найден.');

    const fields = this.assetFields(p.fields ?? {});
    const err = validateAsset({ ...asset, ...fields }, this.assets, asset.id);
    if (err) throw new Error(err);

    const prevStatus = asset.status;
    Object.assign(asset, fields);

    if (fields.status !== undefined && asset.status !== prevStatus) {
      this.pushHistory(
        'ЗАМЕНА',
        asset.inv,
        asset.name,
        prevStatus,
        this.user(p),
        `Статус изменён: «${prevStatus}» → «${asset.status}».`,
      );
    } else {
      this.pushHistory('ИЗМЕНЕНИЕ', asset.inv, asset.name, '', this.user(p), 'Карточка актива обновлена.');
    }
  }

  private deleteAsset(p: Record<string, any>): void {
    const index = this.assets.findIndex(a => a.id === p.id);
    if (index < 0) throw new Error('Актив не найден.');
    const reason = str(p.reason).trim();
    if (!reason) throw new Error('Укажите причину удаления.');

    const [asset] = this.assets.splice(index, 1);
    this.pushHistory('УДАЛЕНИЕ', asset.inv, asset.name, '', this.user(p), reason);
  }

  private assetFields(f: Record<string, any>): Partial<Asset> {
    const out: Partial<Asset> = {};
    type StringKey =
      | 'inv'
      | 'name'
      | 'cat'
      | 'type'
      | 'manuf'
      | 'model'
      | 'serial'
      | 'assignee'
      | 'department'
      | 'zone'
      | 'status'
      | 'note'
      | 'acq'
      | 'lastInv';
    const stringKeys: StringKey[] = [
      'inv', 'name', 'cat', 'type', 'manuf', 'model', 'serial',
      'assignee', 'department', 'zone', 'status', 'note', 'acq', 'lastInv',
    ];
    for (const key of stringKeys) {
      if (f[key] !== undefined && f[key] !== null) out[key] = String(f[key]);
    }
    if (f.cost !== undefined) {
      const parsed = typeof f.cost === 'number' ? f.cost : Number(String(f.cost).replace(',', '.'));
      out.cost = Number.isFinite(parsed) ? parsed : 0;
    }
    return out;
  }

  /* ------------------------------------------------------------ consumables */

  private addConsumable(p: Record<string, any>): void {
    const fields = this.consumableFields(p);
    const err = validateConsumable(fields, this.consumables);
    if (err) throw new Error(err);

    const item: Consumable = {
      id: uid(),
      code: fields.code!.trim(),
      name: fields.name!.trim(),
      cat: (fields.cat ?? '').trim(),
      unit: (fields.unit ?? 'шт.').trim() || 'шт.',
      stock: fields.stock ?? 0,
      min: fields.min ?? 0,
      lastInv: fields.lastInv,
      assignee: (fields.assignee ?? 'Не указано').trim(),
      location: (fields.location ?? '').trim(),
      note: (fields.note ?? '').trim(),
      createdAt: now(),
    };
    this.consumables.push(item);
    this.pushHistory('ДОБАВЛЕНИЕ', item.code, item.name, '—', this.user(p), 'Расходный материал добавлен в реестр.');
  }

  private updateConsumable(p: Record<string, any>): void {
    const item = this.consumables.find(c => c.id === p.id);
    if (!item) throw new Error('Расходник не найден.');

    const fields = this.consumableFields(p.fields ?? {});
    const err = validateConsumable({ ...item, ...fields }, this.consumables, item.id);
    if (err) throw new Error(err);

    Object.assign(item, fields);
    this.pushHistory('ИЗМЕНЕНИЕ', item.code, item.name, '', this.user(p), 'Карточка расходника обновлена.');
  }

  private inventory(p: Record<string, any>): void {
    const item = this.consumables.find(c => c.id === p.id);
    if (!item) throw new Error('Позиция не найдена.');

    const stock = Number(p.stock);
    const min = Number(p.min);
    if (!Number.isFinite(stock) || !Number.isFinite(min)) throw new Error('Укажите числовые значения остатка и минимума.');
    if (stock < 0 || min < 0) throw new Error('Отрицательные значения недопустимы.');

    const prev = `Остаток ${item.stock}, минимум ${item.min}`;
    item.stock = stock;
    item.min = min;
    item.lastInv = now();

    this.pushHistory(
      'ИНВЕНТАРИЗАЦИЯ',
      item.code,
      item.name,
      prev,
      this.user(p),
      `Новое значение: остаток ${stock}, минимум ${min}.`,
    );
  }

  private consumableFields(f: Record<string, any>): Partial<Consumable> {
    const out: Partial<Consumable> = {};
    type StringKey = 'code' | 'name' | 'cat' | 'unit' | 'assignee' | 'location' | 'note' | 'lastInv';
    const stringKeys: StringKey[] = ['code', 'name', 'cat', 'unit', 'assignee', 'location', 'note', 'lastInv'];
    for (const key of stringKeys) {
      if (f[key] !== undefined && f[key] !== null) out[key] = String(f[key]);
    }
    for (const key of ['stock', 'min'] as const) {
      if (f[key] !== undefined) {
        const parsed = typeof f[key] === 'number' ? f[key] : Number(String(f[key]).replace(',', '.'));
        out[key] = Number.isFinite(parsed) ? parsed : 0;
      }
    }
    return out;
  }

  /* -------------------------------------------------------------- incidents */

  private addIncident(p: Record<string, any>): void {
    const err = validateIncident(p);
    if (err) throw new Error(err);

    const incident: Incident = {
      id: `INC-${Date.now().toString(36).toUpperCase()}`,
      title: str(p.title).trim(),
      severity: str(p.severity, 'Средний').trim(),
      status: str(p.status, 'Открыт').trim(),
      related: str(p.related).trim(),
      action: str(p.action).trim(),
      user: str(p.user, 'ИТ-отдел').trim(),
      createdAt: now(),
      updatedAt: now(),
    };
    this.incidents.unshift(incident);
    this.pushHistory('ИНЦИДЕНТ', incident.id, incident.title, '—', incident.user, incident.action);
  }

  private updateIncident(p: Record<string, any>): void {
    const incident = this.incidents.find(i => i.id === p.id);
    if (!incident) throw new Error('Инцидент не найден.');

    const fields: Partial<Incident> = {};
    for (const key of ['title', 'severity', 'status', 'related', 'action', 'user'] as const) {
      if (p.fields?.[key] !== undefined) fields[key] = String(p.fields[key]);
    }

    const err = validateIncident({ ...incident, ...fields });
    if (err) throw new Error(err);

    Object.assign(incident, fields, { updatedAt: now() });
    this.pushHistory('ИНЦИДЕНТ', incident.id, incident.title, '', this.user(p), 'Карточка инцидента обновлена.');
  }

  private resolveIncident(p: Record<string, any>): void {
    const incident = this.incidents.find(i => i.id === p.id);
    if (!incident) throw new Error('Инцидент не найден.');

    const status = str(p.status, 'Решён').trim();
    if (!INCIDENT_STATUSES.includes(status)) throw new Error('Недопустимый статус инцидента.');

    const prev = incident.status;
    incident.status = status;
    incident.updatedAt = now();
    this.pushHistory('ИНЦИДЕНТ', incident.id, incident.title, prev, this.user(p), `Статус изменён на «${status}».`);
  }

  /* ------------------------------------------------------------------- misc */

  private user(p: Record<string, any>): string {
    return str(p.user, 'Оператор').trim() || 'Оператор';
  }

  private pushHistory(op: string, inv: string, name: string, prev: string, user: string, comment: string): void {
    this.history.unshift({ id: uid(), at: now(), op, inv, name, prev, user, comment });
    if (this.history.length > 1000) this.history.length = 1000;
  }

  public exportCsv(): string {
    const cell = (v: unknown): string => {
      const s = String(v ?? '');
      return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines: string[] = [];
    lines.push('Тип;Инв.№;Наименование;Категория;Зона / место;Состояние;Стоимость;Дата');

    for (const a of this.assets) {
      lines.push(
        ['Оборудование', a.inv, a.name, a.cat, a.zone, a.status, a.cost ?? '', a.acq ?? a.createdAt.slice(0, 10)]
          .map(cell)
          .join(';'),
      );
    }
    for (const c of this.consumables) {
      lines.push(
        [
          'Расходник',
          c.code,
          c.name,
          c.cat,
          c.location,
          c.stock <= c.min ? `Требуется закупка (${c.min + 1 - c.stock} ${c.unit})` : 'В норме',
          `${c.stock} / ${c.min}`,
          c.lastInv ?? '',
        ]
          .map(cell)
          .join(';'),
      );
    }
    for (const i of this.incidents) {
      lines.push(
        ['Инцидент', i.id, i.title, i.severity, i.related, i.status, '', i.updatedAt.slice(0, 10)]
          .map(cell)
          .join(';'),
      );
    }
    return lines.join('\r\n');
  }
}
