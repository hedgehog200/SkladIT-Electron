import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

const require = createRequire(import.meta.url);
const { Store } = require('../build/backend/src/store.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sklad-selftest-'));
const store = new Store(dir);
const state = store.getState();

assert.equal(state.assets.length, 14, 'в сиде 14 активов ЦУС');
assert.equal(state.consumables.length, 8, 'в сиде 8 расходников');
assert.equal(state.incidents.length, 2, 'в сиде 2 инцидента');
assert.equal(state.zones.length, 18, 'справочник содержит 18 зон');
assert.equal(state.computed.purchaseCount, 5, '5 позиций ниже порога закупки');
assert.equal(state.computed.purchaseUnits, 38, '38 единиц к закупке');
assert.equal(state.computed.faulty, 1, '1 неисправный актив');

const initialFindings = store.check();
assert.equal(initialFindings.filter(f => f.level === 'error').length, 0, 'в сиде нет ошибок целостности');

const duplicate = store.dispatch('addAsset', {
  inv: 'ЦУС-001',
  name: 'Дубль',
  zone: state.zones[0].name,
  status: 'На складе',
});
assert.equal(duplicate.ok, false, 'дубль инвентарного номера отклонён');

const added = store.dispatch('addAsset', {
  inv: 'ЦУС-015',
  name: 'Тестовый АРМ',
  cat: 'АРМ оператора',
  zone: state.zones[0].name,
  status: 'На складе',
  assignee: 'Тестер',
  cost: 1000,
});
assert.equal(added.ok, true, 'новый актив добавлен');
assert.equal(store.getState().assets.length, 15);

const badZone = store.dispatch('addAsset', { inv: 'ЦУС-016', name: 'Без зоны', zone: '' });
assert.equal(badZone.ok, false, 'актив без зоны отклонён');

const newAsset = store.getState().assets.find(a => a.inv === 'ЦУС-015');
assert.ok(newAsset, 'актив ЦУС-015 найден');

const updated = store.dispatch('updateAsset', {
  id: newAsset.id,
  fields: { status: 'Неисправен — замена' },
});
assert.equal(updated.ok, true, 'статус обновлён');
assert.equal(store.getState().history[0].op, 'ЗАМЕНА', 'замена записана в аудит');
assert.equal(store.getState().history[0].prev, 'На складе');

const deletedWithoutReason = store.dispatch('deleteAsset', { id: newAsset.id });
assert.equal(deletedWithoutReason.ok, false, 'удаление без причины отклонено');

const deleted = store.dispatch('deleteAsset', { id: newAsset.id, reason: 'Самопроверка' });
assert.equal(deleted.ok, true, 'удаление с причиной выполнено');
assert.equal(store.getState().assets.length, 14);

const consumable = store.getState().consumables.find(c => c.code === 'УП-001');
assert.ok(consumable);

const inv = store.dispatch('inventory', { id: consumable.id, stock: 0, min: 20 });
assert.equal(inv.ok, true, 'инвентаризация выполнена');
const afterInv = store.getState().consumables.find(c => c.code === 'УП-001');
assert.equal(afterInv.stock, 0);
assert.equal(store.getState().history[0].op, 'ИНВЕНТАРИЗАЦИЯ');
assert.match(store.getState().history[0].prev, /Остаток 12/, 'прежнее значение зафиксировано');

const incident = store.getState().incidents.find(i => i.id === 'INC-001');
assert.ok(incident);
const resolved = store.dispatch('resolveIncident', { id: incident.id, status: 'Решён' });
assert.equal(resolved.ok, true, 'инцидент закрыт');
assert.equal(store.getState().incidents.find(i => i.id === 'INC-001').status, 'Решён');

const csv = store.exportCsv();
assert.ok(csv.includes('Оборудование'), 'CSV содержит оборудование');
assert.ok(csv.includes('ЦУС-010'), 'CSV содержит ЦУС-010');

const reloaded = new Store(dir);
assert.equal(reloaded.getState().assets.length, 14, 'данные переживают перезапуск');
assert.equal(reloaded.getState().incidents.find(i => i.id === 'INC-001').status, 'Решён');
assert.ok(fs.existsSync(path.join(dir, 'sklad.json.bak')), 'создана резервная копия .bak');

fs.rmSync(dir, { recursive: true, force: true });
console.log('OK: ядро прошло самопроверку (сид, валидация, CRUD, аудит, CSV, персист).');
