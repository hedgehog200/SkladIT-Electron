export interface Zone {
  code: string;
  name: string;
  purpose: string;
  equipment: string;
}

export interface Asset {
  id: string;
  inv: string;
  name: string;
  cat: string;
  type: string;
  manuf: string;
  model: string;
  serial: string;
  assignee: string;
  department: string;
  zone: string;
  status: string;
  cost?: number;
  acq?: string;
  lastInv?: string;
  note: string;
  createdAt: string;
}

export interface Consumable {
  id: string;
  code: string;
  name: string;
  cat: string;
  unit: string;
  stock: number;
  min: number;
  lastInv?: string;
  assignee: string;
  location: string;
  note: string;
  createdAt: string;
}

export interface Incident {
  id: string;
  title: string;
  severity: string;
  status: string;
  related: string;
  action: string;
  user: string;
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  at: string;
  op: string;
  inv: string;
  name: string;
  prev: string;
  user: string;
  comment: string;
}

export interface Computed {
  totalEq: number;
  faulty: number;
  criticalIncidents: number;
  purchaseCount: number;
  purchaseUnits: number;
  consItems: number;
  consUnits: number;
  historyCount: number;
  faultyList: Asset[];
  purchaseList: Consumable[];
}

export interface CheckFinding {
  level: 'error' | 'warn' | 'info';
  text: string;
}

export interface StateView {
  assets: Asset[];
  consumables: Consumable[];
  incidents: Incident[];
  history: HistoryEntry[];
  zones: Zone[];
  statuses: string[];
  assetCats: string[];
  conCats: string[];
  zoneGroups: Record<string, string>;
  computed: Computed;
}

export type OpResult = { ok: true } | { ok: false; error: string };

export interface ExportResult {
  ok: boolean;
  canceled?: boolean;
  path?: string;
  error?: string;
}

export type RunFn = (op: string, payload: unknown, successMessage: string) => Promise<boolean>;

export type TabId =
  | 'summary'
  | 'equipment'
  | 'zones'
  | 'consumables'
  | 'incidents'
  | 'history'
  | 'check';
