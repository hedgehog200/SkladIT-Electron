import React, { useMemo, useState } from 'react';
import { Asset, RunFn, StateView } from '../types';
import { fmtDate, fmtMoney } from '../lib/format';
import { statusTone } from '../lib/ui';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface Props {
  state: StateView;
  onRun: RunFn;
  busy: boolean;
}

interface AssetDraft {
  inv: string;
  name: string;
  cat: string;
  zone: string;
  status: string;
  assignee: string;
  cost: string;
  acq: string;
  note: string;
}

const draftFrom = (asset: Asset): AssetDraft => ({
  inv: asset.inv,
  name: asset.name,
  cat: asset.cat,
  zone: asset.zone,
  status: asset.status,
  assignee: asset.assignee,
  cost: asset.cost === undefined ? '' : String(asset.cost),
  acq: asset.acq ? asset.acq.slice(0, 10) : '',
  note: asset.note,
});

const emptyDraft = (state: StateView): AssetDraft => ({
  inv: '',
  name: '',
  cat: state.assetCats[0] ?? '',
  zone: state.zones[0]?.name ?? '',
  status: state.statuses[0] ?? 'В эксплуатации',
  assignee: 'ИТ-отдел',
  cost: '',
  acq: '',
  note: '',
});

export const Equipment: React.FC<Props> = ({ state, onRun, busy }) => {
  const [search, setSearch] = useState('');
  const [zone, setZone] = useState('');
  const [status, setStatus] = useState('');
  const [cat, setCat] = useState('');

  const [editor, setEditor] = useState<{ id?: string; draft: AssetDraft } | null>(null);
  const [deleting, setDeleting] = useState<Asset | null>(null);
  const [reason, setReason] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.assets.filter(a => {
      const haystack = [a.inv, a.name, a.cat, a.model, a.serial, a.assignee, a.zone].join(' ').toLowerCase();
      return (
        (!q || haystack.includes(q)) &&
        (!zone || a.zone === zone) &&
        (!status || a.status === status) &&
        (!cat || a.cat === cat)
      );
    });
  }, [state.assets, search, zone, status, cat]);

  const submitEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;

    const d = editor.draft;
    const payload = {
      inv: d.inv.trim(),
      name: d.name.trim(),
      cat: d.cat,
      zone: d.zone,
      status: d.status,
      assignee: d.assignee.trim(),
      cost: d.cost.trim() === '' ? undefined : Number(d.cost.replace(',', '.')),
      acq: d.acq || undefined,
      note: d.note.trim(),
    };

    const ok = editor.id
      ? await onRun('updateAsset', { id: editor.id, fields: payload }, 'Карточка оборудования обновлена.')
      : await onRun('addAsset', payload, 'Оборудование добавлено в реестр.');

    if (ok) setEditor(null);
  };

  const submitDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleting) return;
    const ok = await onRun('deleteAsset', { id: deleting.id, reason: reason.trim() }, 'Актив удалён из реестра.');
    if (ok) {
      setDeleting(null);
      setReason('');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setZone('');
    setStatus('');
    setCat('');
  };

  const hasFilters = Boolean(search || zone || status || cat);

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>Оборудование</h2>
          <p className="view-sub">Реестр ИТ-активов склада: {state.assets.length} позиций в 18 зонах.</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setEditor({ draft: emptyDraft(state) })}
          disabled={busy}
        >
          <Icon name="plus" size={16} />
          Добавить актив
        </button>
      </div>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input
            className="input input-search"
            placeholder="Инв. №, название, модель, ответственный…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Поиск по оборудованию"
          />
        </label>

        <select className="select" value={zone} onChange={e => setZone(e.target.value)} aria-label="Фильтр по зоне">
          <option value="">Все зоны</option>
          {state.zones.map(z => (
            <option key={z.name} value={z.name}>
              {z.name}
            </option>
          ))}
        </select>

        <select className="select" value={status} onChange={e => setStatus(e.target.value)} aria-label="Фильтр по состоянию">
          <option value="">Любое состояние</option>
          {state.statuses.map(s => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select className="select" value={cat} onChange={e => setCat(e.target.value)} aria-label="Фильтр по категории">
          <option value="">Все категории</option>
          {state.assetCats.map(c => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        {hasFilters && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={resetFilters}>
            Сбросить
          </button>
        )}
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Инв. №</th>
                <th>Наименование</th>
                <th>Зона склада</th>
                <th>Состояние</th>
                <th>Ответственный</th>
                <th className="ta-right">Стоимость</th>
                <th>Добавлен</th>
                <th className="ta-right">Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state compact">
                      <span className="empty-title">Ничего не найдено</span>
                      <span className="empty-text">
                        {hasFilters ? 'Измените фильтры или сбросьте их.' : 'В реестре пока нет оборудования.'}
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(asset => (
                  <tr key={asset.id}>
                    <td className="mono nowrap">{asset.inv}</td>
                    <td>
                      <div className="cell-strong">{asset.name}</div>
                      <div className="cell-sub">
                        {asset.cat}
                        {asset.model ? ` · ${asset.model}` : ''}
                      </div>
                    </td>
                    <td className="cell-muted">{asset.zone}</td>
                    <td>
                      <span className={`chip chip-${statusTone(asset.status)}`}>{asset.status}</span>
                    </td>
                    <td>
                      <div>{asset.assignee}</div>
                    </td>
                    <td className="num ta-right">{fmtMoney(asset.cost)}</td>
                    <td className="cell-muted nowrap">{fmtDate(asset.acq ?? asset.createdAt)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Редактировать"
                          aria-label={`Редактировать ${asset.inv}`}
                          onClick={() => setEditor({ id: asset.id, draft: draftFrom(asset) })}
                          disabled={busy}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Удалить"
                          aria-label={`Удалить ${asset.inv}`}
                          onClick={() => {
                            setDeleting(asset);
                            setReason('');
                          }}
                          disabled={busy}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="table-foot">
          Показано {filtered.length} из {state.assets.length}
        </div>
      </div>

      {editor && (
        <Modal
          title={editor.id ? 'Редактирование актива' : 'Новый актив'}
          subtitle="Инвентарный номер уникален, зона — из справочника зон склада."
          onClose={() => setEditor(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setEditor(null)}>
                Отмена
              </button>
              <button type="submit" form="asset-form" className="btn btn-primary" disabled={busy}>
                {editor.id ? 'Сохранить' : 'Добавить'}
              </button>
            </>
          }
        >
          <form id="asset-form" className="form-grid" onSubmit={submitEditor}>
            <label className="field">
              <span className="form-label">Инвентарный номер *</span>
              <input
                className="input"
                required
                maxLength={50}
                value={editor.draft.inv}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, inv: e.target.value } })}
                placeholder="ЦУС-015"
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
                placeholder="АРМ оператора ЦУС"
              />
            </label>

            <label className="field">
              <span className="form-label">Категория</span>
              <select
                className="select"
                value={editor.draft.cat}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, cat: e.target.value } })}
              >
                {state.assetCats.map(c => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="form-label">Зона склада *</span>
              <select
                className="select"
                value={editor.draft.zone}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, zone: e.target.value } })}
              >
                {state.zones.map(z => (
                  <option key={z.name} value={z.name}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="form-label">Состояние</span>
              <select
                className="select"
                value={editor.draft.status}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, status: e.target.value } })}
              >
                {state.statuses.map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="form-label">Ответственный</span>
              <input
                className="input"
                value={editor.draft.assignee}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, assignee: e.target.value } })}
              />
            </label>

            <label className="field">
              <span className="form-label">Стоимость, ₽</span>
              <input
                className="input"
                type="number"
                min="0"
                step="1"
                value={editor.draft.cost}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, cost: e.target.value } })}
                placeholder="0"
              />
            </label>

            <label className="field">
              <span className="form-label">Дата ввода</span>
              <input
                className="input"
                type="date"
                value={editor.draft.acq}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, acq: e.target.value } })}
              />
            </label>

            <label className="field form-span2">
              <span className="form-label">Примечание</span>
              <textarea
                className="textarea"
                rows={3}
                value={editor.draft.note}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, note: e.target.value } })}
                placeholder="Например: не прошёл входную диагностику (Инцидент 1)."
              />
            </label>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal
          title="Удалить актив?"
          subtitle={`${deleting.inv} · ${deleting.name}`}
          onClose={() => setDeleting(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setDeleting(null)}>
                Отмена
              </button>
              <button type="submit" form="delete-form" className="btn btn-danger" disabled={busy}>
                Удалить
              </button>
            </>
          }
        >
          <form id="delete-form" onSubmit={submitDelete}>
            <p className="form-note">
              Действие попадёт в журнал аудита. Укажите причину удаления — без неё ядро отклонит операцию.
            </p>
            <label className="field">
              <span className="form-label">Причина *</span>
              <textarea
                className="textarea"
                rows={3}
                required
                value={reason}
                onChange={e => setReason(e.target.value)}
                placeholder="Списано после диагностики, заменено на ЦУС-014"
              />
            </label>
          </form>
        </Modal>
      )}
    </div>
  );
};
