import React, { useMemo, useState } from 'react';
import { Incident, RunFn, StateView } from '../types';
import { fmtDate } from '../lib/format';
import { incidentTone, severityTone } from '../lib/ui';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface Props {
  state: StateView;
  onRun: RunFn;
  busy: boolean;
}

interface Draft {
  title: string;
  severity: string;
  status: string;
  related: string;
  action: string;
}

const draftFrom = (i: Incident): Draft => ({
  title: i.title,
  severity: i.severity,
  status: i.status,
  related: i.related,
  action: i.action,
});

const emptyDraft = (): Draft => ({
  title: '',
  severity: 'Средний',
  status: 'Открыт',
  related: '',
  action: '',
});

export const Incidents: React.FC<Props> = ({ state, onRun, busy }) => {
  const [editor, setEditor] = useState<{ id?: string; draft: Draft } | null>(null);
  const [statusFilter, setStatusFilter] = useState('');

  const filtered = useMemo(
    () => state.incidents.filter(i => !statusFilter || i.status === statusFilter),
    [state.incidents, statusFilter],
  );

  const openCount = state.incidents.filter(i => i.status !== 'Решён' && i.status !== 'Закрыт').length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const d = editor.draft;
    const payload = {
      title: d.title.trim(),
      severity: d.severity,
      status: d.status,
      related: d.related.trim(),
      action: d.action.trim(),
    };

    const ok = editor.id
      ? await onRun('updateIncident', { id: editor.id, fields: payload }, 'Инцидент обновлён.')
      : await onRun('addIncident', payload, 'Инцидент зарегистрирован.');

    if (ok) setEditor(null);
  };

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>Инциденты</h2>
          <p className="view-sub">
            {state.incidents.length} записей · открытых: {openCount} · критических незакрытых: {state.computed.criticalIncidents}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditor({ draft: emptyDraft() })} disabled={busy}>
          <Icon name="plus" size={16} />
          Зарегистрировать
        </button>
      </div>

      <div className="toolbar">
        <select className="select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Фильтр по статусу">
          <option value="">Все статусы</option>
          {['Открыт', 'В работе', 'Решён', 'Закрыт'].map(s => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <span className="hint-text">Инцидент 1 — непроверенные ПК и замена. Инцидент 2 — поджог ЦУС.</span>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <span className="empty-icon">
              <Icon name="shield" size={26} />
            </span>
            <span className="empty-title">Инцидентов нет</span>
            <span className="empty-text">По выбранному фильтру записей не найдено.</span>
          </div>
        </div>
      ) : (
        <div className="incident-grid">
          {filtered.map(inc => {
            const closed = inc.status === 'Решён' || inc.status === 'Закрыт';
            return (
              <article key={inc.id} className="card incident-card">
                <div className="incident-head">
                  <div className="incident-chips">
                    <span className={`chip chip-${severityTone(inc.severity)}`}>{inc.severity}</span>
                    <span className={`chip chip-${incidentTone(inc.status)}`}>{inc.status}</span>
                  </div>
                  <span className="mono cell-sub">{inc.id}</span>
                </div>

                <h3 className="incident-title">{inc.title}</h3>

                <dl className="incident-facts">
                  <div>
                    <dt>Связанные активы</dt>
                    <dd>{inc.related || '—'}</dd>
                  </div>
                  <div>
                    <dt>Действие</dt>
                    <dd>{inc.action || '—'}</dd>
                  </div>
                </dl>

                <div className="incident-meta">
                  <span>Создан: {fmtDate(inc.createdAt)}</span>
                  <span>Обновлён: {fmtDate(inc.updatedAt)}</span>
                  <span>{inc.user}</span>
                </div>

                <div className="incident-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditor({ id: inc.id, draft: draftFrom(inc) })} disabled={busy}>
                    <Icon name="edit" size={15} />
                    Изменить
                  </button>
                  {!closed && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onRun('resolveIncident', { id: inc.id, status: 'Решён' }, `Инцидент ${inc.id} закрыт.`)}
                      disabled={busy}
                    >
                      <Icon name="check" size={15} />
                      Решён
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {editor && (
        <Modal
          title={editor.id ? 'Инцидент' : 'Новый инцидент'}
          subtitle="Запись сохраняется в журнале аудита."
          onClose={() => setEditor(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setEditor(null)}>
                Отмена
              </button>
              <button type="submit" form="incident-form" className="btn btn-primary" disabled={busy}>
                Сохранить
              </button>
            </>
          }
        >
          <form id="incident-form" className="form-grid" onSubmit={submit}>
            <label className="field form-span2">
              <span className="form-label">Заголовок *</span>
              <input
                className="input"
                required
                maxLength={200}
                value={editor.draft.title}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, title: e.target.value } })}
                placeholder="Непроверенные ПК при вводе склада"
              />
            </label>

            <label className="field">
              <span className="form-label">Срочность</span>
              <select
                className="select"
                value={editor.draft.severity}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, severity: e.target.value } })}
              >
                {['Низкий', 'Средний', 'Высокий', 'Критический'].map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="form-label">Статус</span>
              <select
                className="select"
                value={editor.draft.status}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, status: e.target.value } })}
              >
                {['Открыт', 'В работе', 'Решён', 'Закрыт'].map(s => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="field form-span2">
              <span className="form-label">Связанные активы</span>
              <input
                className="input"
                value={editor.draft.related}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, related: e.target.value } })}
                placeholder="ЦУС-010, ЦУС-001"
              />
            </label>

            <label className="field form-span2">
              <span className="form-label">План действий</span>
              <textarea
                className="textarea"
                rows={3}
                value={editor.draft.action}
                onChange={e => setEditor({ ...editor, draft: { ...editor.draft, action: e.target.value } })}
              />
            </label>
          </form>
        </Modal>
      )}
    </div>
  );
};
