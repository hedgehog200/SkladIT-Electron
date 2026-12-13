import React, { useMemo, useState } from 'react';
import { Consumable, RunFn, StateView } from '../types';
import { fmtDate } from '../lib/format';import { Icon } from './Icon';
import { Modal } from './Modal';

interface Props {
  state: StateView;
  onRun: RunFn;
  busy: boolean;
}

interface Draft {
  code: string;
  name: string;
  cat: string;
  unit: string;
  stock: string;
  min: string;
  location: string;
  assignee: string;
  note: string;
}

const draftFrom = (c: Consumable): Draft => ({
  code: c.code,
  name: c.name,
  cat: c.cat,
  unit: c.unit,
  stock: String(c.stock),
  min: String(c.min),
  location: c.location,
  assignee: c.assignee,
  note: c.note,
});

const emptyDraft = (state: StateView): Draft => ({
  code: '',
  name: '',
  cat: state.conCats[0] ?? '',
  unit: 'шт.',
  stock: '0',
  min: '0',
  location: state.zones[0]?.name ?? '',
  assignee: 'Кладовщик',
  note: '',
});

export const Consumables: React.FC<Props> = ({ state, onRun, busy }) => {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [onlyPurchase, setOnlyPurchase] = useState(false);

  const [editor, setEditor] = useState<{ id?: string; draft: Draft } | null>(null);
  const [inventory, setInventory] = useState<{ item: Consumable; stock: string; min: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.consumables.filter(c => {
      const haystack = [c.code, c.name, c.cat, c.location, c.assignee].join(' ').toLowerCase();
      return (
        (!q || haystack.includes(q)) &&
        (!cat || c.cat === cat) &&
        (!onlyPurchase || c.stock <= c.min)
      );
    });
  }, [state.consumables, search, cat, onlyPurchase]);

  const totalUnits = state.consumables.reduce((sum, c) => sum + c.stock, 0);

  const submitEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const d = editor.draft;
    const payload = {
      code: d.code.trim(),
      name: d.name.trim(),
      cat: d.cat,
      unit: d.unit.trim() || 'шт.',
      stock: Number(d.stock.replace(',', '.')) || 0,
      min: Number(d.min.replace(',', '.')) || 0,
      location: d.location.trim(),
      assignee: d.assignee.trim(),
      note: d.note.trim(),
    };

    const ok = editor.id
      ? await onRun('updateConsumable', { id: editor.id, fields: payload }, 'Карточка расходника обновлена.')
      : await onRun('addConsumable', payload, 'Расходный материал добавлен.');

    if (ok) setEditor(null);
  };

  const submitInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inventory) return;
    const ok = await onRun(
      'inventory',
      {
        id: inventory.item.id,
        stock: Number(inventory.stock.replace(',', '.')) || 0,
        min: Number(inventory.min.replace(',', '.')) || 0,
      },
      `Инвентаризация ${inventory.item.code} зафиксирована.`,
    );
    if (ok) setInventory(null);
  };

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>Расходные материалы</h2>
          <p className="view-sub">
            {state.consumables.length} позиций · {totalUnits} единиц на складе · {state.computed.purchaseCount} требуют закупки
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditor({ draft: emptyDraft(state) })} disabled={busy}>
          <Icon name="plus" size={16} />
          Добавить позицию
        </button>
      </div>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input
            className="input input-search"
            placeholder="Код, название, место хранения…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Поиск по расходникам"
          />
        </label>

        <select className="select" value={cat} onChange={e => setCat(e.target.value)} aria-label="Категория">
          <option value="">Все категории</option>
          {state.conCats.map(c => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <label className="check">
          <input type="checkbox" checked={onlyPurchase} onChange={e => setOnlyPurchase(e.target.checked)} />
          Только к закупке
        </label>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Код</th>
                <th>Наименование</th>
                <th>Категория</th>
                <th className="ta-right">Остаток</th>
                <th className="ta-right">Минимум</th>
                <th>Закупка</th>
                <th className="ta-right">Рекомендуется</th>
                <th>Место / инвентаризация</th>
                <th className="ta-right">Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state compact">
                      <span className="empty-title">Позиции не найдены</span>
                      <span className="empty-text">Измените фильтры или добавьте расходный материал.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(c => {
                  const need = c.stock <= c.min;
                  return (
                    <tr key={c.id}>
                      <td className="mono nowrap">{c.code}</td>
                      <td>
                        <div className="cell-strong">{c.name}</div>
                        <div className="cell-sub">{c.unit}</div>
                      </td>
                      <td className="cell-muted">{c.cat}</td>
                      <td className="num ta-right">{c.stock}</td>
                      <td className="num ta-right">{c.min}</td>
                      <td>
                        <span className={`chip chip-${need ? 'warn' : 'ok'}`}>{need ? 'Требуется' : 'В норме'}</span>
                      </td>
                      <td className="num ta-right">{need ? c.min + 1 - c.stock : 0}</td>
                      <td>
                        <div className="cell-muted">{c.location || '—'}</div>
                        <div className="cell-sub">
                          {fmtDate(c.lastInv)} · {c.assignee}
                        </div>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Инвентаризация"
                            aria-label={`Инвентаризация ${c.code}`}
                            onClick={() => setInventory({ item: c, stock: String(c.stock), min: String(c.min) })}
                            disabled={busy}
                          >
                            <Icon name="trend" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Редактировать"
                            aria-label={`Редактировать ${c.code}`}
                            onClick={() => setEditor({ id: c.id, draft: draftFrom(c) })}
                            disabled={busy}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="table-foot">
          Показано {filtered.length} из {state.consumables.length}
        </div>
      </div>

      {editor && (
        <Modal
          title={editor.id ? 'Редактирование расходника' : 'Новый расходный материал'}
          subtitle="Порог закупки: остаток ≤ минимума, рекомендуется закупить «минимум + 1 − остаток»."
          onClose={() => setEditor(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setEditor(null)}>
                Отмена
              </button>
              <button type="submit" form="consumable-form" className="btn btn-primary" disabled={busy}>
                {editor.id ? 'Сохранить' : 'Добавить'}
              </button>
            </>
          }
        >
          <form id="consumable-form" className="form-grid" onSubmit={submitEditor}>
            <label className="field">
              <span className="form-label">Код *</span>
              <input
                className="input"
                required
                maxLength={50}
                value={editor.draft.code}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, code: e.target.value } })}
                placeholder="УП-009"
              />
            </label>

            <label className="field">
              <span className="form-label">Наименование *</span>
              <input
                className="input"
                required
                maxLength={200}
                value={editor.draft.name}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, name: e.target.value } })}
                placeholder="Стретч-плёнка"
              />
            </label>

            <label className="field">
              <span className="form-label">Категория</span>
              <select
                className="select"
                value={editor.draft.cat}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, cat: e.target.value } })}
              >
                {state.conCats.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="form-label">Единица</span>
              <input
                className="input"
                value={editor.draft.unit}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, unit: e.target.value } })}
                placeholder="шт. / рулон / пара"
              />
            </label>

            <label className="field">
              <span className="form-label">Остаток</span>
              <input
                className="input"
                type="number"
                min="0"
                value={editor.draft.stock}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, stock: e.target.value } })}
              />
            </label>

            <label className="field">
              <span className="form-label">Минимальный запас</span>
              <input
                className="input"
                type="number"
                min="0"
                value={editor.draft.min}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, min: e.target.value } })}
              />
            </label>

            <label className="field">
              <span className="form-label">Место хранения</span>
              <input
                className="input"
                value={editor.draft.location}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, location: e.target.value } })}
              />
            </label>

            <label className="field">
              <span className="form-label">Ответственный</span>
              <input
                className="input"
                value={editor.draft.assignee}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, assignee: e.target.value } })}
              />
            </label>

            <label className="field form-span2">
              <span className="form-label">Примечание</span>
              <textarea
                className="textarea"
                rows={2}
                value={editor.draft.note}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, note: e.target.value } })}
              />
            </label>
          </form>
        </Modal>
      )}

      {inventory && (
        <Modal
          title="Инвентаризация"
          subtitle={`${inventory.item.code} · ${inventory.item.name}`}
          onClose={() => setInventory(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setInventory(null)}>
                Отмена
              </button>
              <button type="submit" form="inventory-form" className="btn btn-primary" disabled={busy}>
                Зафиксировать
              </button>
            </>
          }
        >
          <form id="inventory-form" className="form-grid" onSubmit={submitInventory}>
            <label className="field">
              <span className="form-label">Фактический остаток</span>
              <input
                className="input"
                type="number"
                min="0"
                required
                value={inventory.stock}
                onChange={e => setInventory({ ...inventory, stock: e.target.value })}
              />
            </label>
            <label className="field">
              <span className="form-label">Минимальный запас</span>
              <input
                className="input"
                type="number"
                min="0"
                required
                value={inventory.min}
                onChange={e => setInventory({ ...inventory, min: e.target.value })}
              />
            </label>
            <p className="form-note form-span2">
              Текущее значение: остаток {inventory.item.stock}, минимум {inventory.item.min}. Операция попадёт в журнал аудита.
            </p>
          </form>
        </Modal>
      )}
    </div>
  );
};
