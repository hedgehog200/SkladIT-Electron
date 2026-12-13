import React from 'react';
import { StateView, TabId } from '../types';
import { fmtDate, fmtMoney, fmtNumber, qty } from '../lib/format';
import { opTone } from '../lib/ui';
import { Icon, IconName } from './Icon';

interface Props {
  state: StateView;
  onNavigate: (tab: TabId) => void;
}

export const Dashboard: React.FC<Props> = ({ state, onNavigate }) => {
  const c = state.computed;

  const stats: Array<{ label: string; value: string; sub: string; icon: IconName; tone: string }> = [
    { label: 'Оборудование', value: fmtNumber(c.totalEq), sub: 'активов в реестре ЦУС', icon: 'monitor', tone: 'accent' },
    { label: 'Неисправно', value: fmtNumber(c.faulty), sub: 'к замене или диагностике', icon: 'alert', tone: 'warn' },
    { label: 'Критические инциденты', value: fmtNumber(c.criticalIncidents), sub: 'не закрыты', icon: 'shield', tone: 'danger' },
    { label: 'Позиции к закупке', value: fmtNumber(c.purchaseCount), sub: `${c.purchaseUnits} ед. по порогу`, icon: 'package', tone: 'violet' },
    { label: 'Расходники', value: fmtNumber(c.consItems), sub: `${fmtNumber(c.consUnits)} ед. на складе`, icon: 'warehouse', tone: 'ok' },
    { label: 'События аудита', value: fmtNumber(c.historyCount), sub: 'записей в журнале', icon: 'clock', tone: 'neutral' },
  ];

  const groupStats = ['ОП', 'ВС', 'ИН', 'АБ'].map(code => {
    const zones = state.zones.filter(z => z.code === code);
    const names = new Set(zones.map(z => z.name));
    const assets = state.assets.filter(a => names.has(a.zone)).length;
    return { code, title: state.zoneGroups[code] ?? code, zones: zones.length, assets };
  });
  const maxGroupAssets = Math.max(1, ...groupStats.map(g => g.assets));
  const totalCost = state.assets.reduce((sum, a) => sum + (a.cost ?? 0), 0);

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>Сводка по складу</h2>
          <p className="view-sub">Склад сборок системных блоков ООО «Смешнявки» · ЦУС и 18 зон хранения.</p>
        </div>
        <span className="cost-total">
          <span className="cell-sub">Балансовая стоимость</span>
          <strong>{fmtMoney(totalCost)}</strong>
        </span>
      </div>

      <div className="stat-grid">
        {stats.map(s => (
          <div key={s.label} className="stat">
            <span className={`stat-ic tone-${s.tone}`}>
              <Icon name={s.icon} size={20} />
            </span>
            <span className="stat-value">{s.value}</span>
            <span className="stat-label">{s.label}</span>
            <span className="stat-sub">{s.sub}</span>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Сигналы склада</h3>
            <span className="card-sub">требуют решения</span>
          </div>

          <div className="signal-list">
            {c.purchaseList.slice(0, 4).map(item => (
              <div key={item.id} className="signal">
                <span className="signal-dot tone-warn" />
                <div className="signal-body">
                  <span className="signal-title">
                    {item.code} · {item.name}
                  </span>
                  <span className="cell-sub">
                    остаток {item.stock} при минимуме {item.min} — закупить {qty(item.min + 1 - item.stock, item.unit)}
                  </span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('consumables')}>
                  Открыть
                </button>
              </div>
            ))}

            {c.faultyList.slice(0, 4).map(asset => (
              <div key={asset.id} className="signal">
                <span className="signal-dot tone-danger" />
                <div className="signal-body">
                  <span className="signal-title">
                    {asset.inv} · {asset.name}
                  </span>
                  <span className="cell-sub">{asset.status}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('equipment')}>
                  Открыть
                </button>
              </div>
            ))}

            {c.purchaseList.length === 0 && c.faultyList.length === 0 && (
              <div className="empty-state compact">
                <span className="empty-title">Сигналов нет</span>
                <span className="empty-text">Все остатки выше минимума, неисправного оборудования нет.</span>
              </div>
            )}
          </div>

          {(c.purchaseList.length > 4 || c.faultyList.length > 4) && (
            <button type="button" className="card-link" onClick={() => onNavigate('consumables')}>
              Показать все сигналы →
            </button>
          )}
        </section>

        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Процесс склада</h3>
            <span className="card-sub">этапы 1–5</span>
          </div>
          <ol className="flow-list">
            {[
              ['Э1', 'Физический аудит', 'Приёмка и проверка поступивших сборок'],
              ['Э2', 'Инвентаризация ЦУС', 'Сверка 14 позиций ЦУС с реестром'],
              ['Э3', 'ИТ-процессы', 'Учёт, статусы, закупки расходников'],
              ['Э4', 'Расширение', 'Резервные комплекты и новые зоны'],
              ['Э5', 'ИБ', 'Защита ЦУС, видеонаблюдение, аудит'],
            ].map(([step, title, text]) => (
              <li key={step} className="flow-step">
                <span className="flow-index">{step}</span>
                <div>
                  <div className="flow-title">{title}</div>
                  <div className="cell-sub">{text}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Последние события</h3>
            <button type="button" className="card-link" onClick={() => onNavigate('history')}>
              Вся история →
            </button>
          </div>
          <ul className="feed">
            {state.history.slice(0, 5).map(h => (
              <li key={h.id} className="feed-item">
                <span className={`chip chip-${opTone(h.op)}`}>{h.op}</span>
                <div className="feed-body">
                  <span className="feed-title">
                    {h.inv} · {h.name}
                  </span>
                  <span className="cell-sub">{h.comment || h.prev || '—'}</span>
                </div>
                <span className="cell-sub nowrap">{fmtDate(h.at)}</span>
              </li>
            ))}
            {state.history.length === 0 && (
              <li className="empty-state compact">
                <span className="empty-title">Журнал пуст</span>
                <span className="empty-text">События появятся после первой операции.</span>
              </li>
            )}
          </ul>
        </section>

        <section className="card">
          <div className="card-head">
            <h3 className="card-title">Зоны по группам</h3>
            <button type="button" className="card-link" onClick={() => onNavigate('zones')}>
              Все зоны →
            </button>
          </div>
          <ul className="group-bars">
            {groupStats.map(g => (
              <li key={g.code} className="group-bar">
                <div className="group-bar-head">
                  <span className="zone-code small">{g.code}</span>
                  <span className="group-bar-title">{g.title}</span>
                  <span className="cell-sub nowrap">
                    {g.zones} зон · {g.assets} ед.
                  </span>
                </div>
                <div className="meter">
                  <span style={{ width: `${Math.max(6, (g.assets / maxGroupAssets) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
