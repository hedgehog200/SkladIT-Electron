import React, { useMemo, useState } from 'react';
import { StateView } from '../types';
import { fmtDateTime } from '../lib/format';
import { opTone } from '../lib/ui';
import { Icon } from './Icon';

interface Props {
  state: StateView;
}

const OPS = ['ДОБАВЛЕНИЕ', 'ИЗМЕНЕНИЕ', 'ЗАМЕНА', 'ИНВЕНТАРИЗАЦИЯ', 'УДАЛЕНИЕ', 'ИНЦИДЕНТ'];

export const History: React.FC<Props> = ({ state }) => {
  const [search, setSearch] = useState('');
  const [op, setOp] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.history.filter(h => {
      const haystack = [h.inv, h.name, h.user, h.comment, h.op].join(' ').toLowerCase();
      return (!q || haystack.includes(q)) && (!op || h.op === op);
    });
  }, [state.history, search, op]);

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>История операций</h2>
          <p className="view-sub">Журнал аудита: {state.history.length} событий, новые сверху.</p>
        </div>
      </div>

      <div className="toolbar">
        <label className="search">
          <Icon name="search" size={16} />
          <input
            className="input input-search"
            placeholder="Актив, инв. №, сотрудник, комментарий…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Поиск по истории"
          />
        </label>

        <select className="select" value={op} onChange={e => setOp(e.target.value)} aria-label="Тип операции">
          <option value="">Все операции</option>
          {OPS.map(o => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Дата и время</th>
                <th>Операция</th>
                <th>Объект</th>
                <th>Прежнее состояние</th>
                <th>Пользователь</th>
                <th>Комментарий</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state compact">
                      <span className="empty-title">Событий не найдено</span>
                      <span className="empty-text">Измените фильтр или выполните операцию в реестре.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(h => (
                  <tr key={h.id}>
                    <td className="mono nowrap">{fmtDateTime(h.at)}</td>
                    <td>
                      <span className={`chip chip-${opTone(h.op)}`}>{h.op}</span>
                    </td>
                    <td>
                      <div className="cell-strong mono">{h.inv}</div>
                      <div className="cell-sub">{h.name}</div>
                    </td>
                    <td className="cell-muted">{h.prev || '—'}</td>
                    <td>{h.user}</td>
                    <td className="cell-muted">{h.comment || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="table-foot">
          Показано {filtered.length} из {state.history.length}
        </div>
      </div>
    </div>
  );
};
