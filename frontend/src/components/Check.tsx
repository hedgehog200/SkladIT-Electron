import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { CheckFinding, StateView } from '../types';
import { fmtNumber } from '../lib/format';
import { Icon } from './Icon';

interface Props {
  state: StateView;
  dataFile?: string;
}

const levelLabel: Record<CheckFinding['level'], string> = {
  error: 'Ошибка',
  warn: 'Замечание',
  info: 'Инфо',
};

export const Check: React.FC<Props> = ({ state, dataFile }) => {
  const [findings, setFindings] = useState<CheckFinding[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setFindings(await api.check());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  const errors = findings?.filter(f => f.level === 'error').length ?? 0;
  const warnings = findings?.filter(f => f.level === 'warn').length ?? 0;
  const clean = findings !== null && findings.length === 0;

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>Проверка целостности</h2>
          <p className="view-sub">Контроль дублей, справочника зон, остатков и связей инцидентов с активами.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => void run()} disabled={busy}>
          <Icon name="refresh" size={16} />
          {busy ? 'Проверяю…' : 'Проверить снова'}
        </button>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <span className="stat-ic tone-accent">
            <Icon name="monitor" size={20} />
          </span>
          <span className="stat-value">{fmtNumber(state.assets.length)}</span>
          <span className="stat-label">активов в реестре</span>
        </div>
        <div className="stat">
          <span className="stat-ic tone-ok">
            <Icon name="check" size={20} />
          </span>
          <span className="stat-value">{findings === null ? '—' : fmtNumber(errors)}</span>
          <span className="stat-label">ошибок целостности</span>
        </div>
        <div className="stat">
          <span className="stat-ic tone-warn">
            <Icon name="alert" size={20} />
          </span>
          <span className="stat-value">{findings === null ? '—' : fmtNumber(warnings)}</span>
          <span className="stat-label">замечаний</span>
        </div>
        <div className="stat">
          <span className={`stat-ic ${clean ? 'tone-ok' : 'tone-violet'}`}>
            <Icon name="shield" size={20} />
          </span>
          <span className="stat-value">{findings === null ? '—' : clean ? 'OK' : 'Внимание'}</span>
          <span className="stat-label">итоговый статус</span>
        </div>
      </div>

      {error && (
        <div className="banner banner-error">
          <Icon name="alert" size={18} />
          <span>{error}</span>
        </div>
      )}

      {busy && findings === null && (
        <div className="card">
          <div className="empty-state">
            <span className="empty-title">Проверяю реестр…</span>
            <span className="empty-text">Сверяю активы, зоны, расходники и связи инцидентов.</span>
          </div>
        </div>
      )}

      {clean && (
        <div className="card check-ok">
          <span className="empty-icon tone-ok">
            <Icon name="shield" size={26} />
          </span>
          <div>
            <h3 className="empty-title">Реестр целостен</h3>
            <p className="empty-text">
              Дублей, битых ссылок и некорректных значений не найдено. Все инциденты связаны с существующими активами.
            </p>
          </div>
        </div>
      )}

      {findings !== null && findings.length > 0 && (
        <div className="card">
          <div className="card-head">
            <h3 className="card-title">Результаты проверки</h3>
            <span className="card-sub">{findings.length} записей</span>
          </div>
          <ul className="finding-list">
            {findings.map((f, i) => (
              <li key={i} className={`finding finding-${f.level}`}>
                <span className="finding-badge">{levelLabel[f.level]}</span>
                <span className="finding-text">{f.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h3 className="card-title">Хранилище данных</h3>
        </div>
        <dl className="kv">
          <div>
            <dt>Файл реестра</dt>
            <dd className="mono">{dataFile ?? '—'}</dd>
          </div>
          <div>
            <dt>Формат</dt>
            <dd>JSON · резервная копия .bak при каждом сохранении</dd>
          </div>
          <div>
            <dt>Состав</dt>
            <dd>
              {state.assets.length} активов · {state.consumables.length} расходников · {state.incidents.length} инцидентов ·{' '}
              {state.history.length} событий аудита
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
};
