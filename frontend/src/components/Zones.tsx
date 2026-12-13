import React, { useMemo } from 'react';
import { StateView } from '../types';
import { Icon } from './Icon';

interface Props {
  state: StateView;
}

const GROUP_ORDER = ['ОП', 'ВС', 'ИН', 'АБ'];

export const Zones: React.FC<Props> = ({ state }) => {
  const assetsByZone = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of state.assets) map.set(a.zone, (map.get(a.zone) ?? 0) + 1);
    return map;
  }, [state.assets]);

  const groups = useMemo(
    () =>
      GROUP_ORDER.map(code => ({
        code,
        title: state.zoneGroups[code] ?? code,
        zones: state.zones.filter(z => z.code === code),
      })).filter(g => g.zones.length > 0),
    [state.zones, state.zoneGroups],
  );

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>Зоны склада</h2>
          <p className="view-sub">
            18 зон в 4 группах по «Практической работе №14» — от приёмки до карантина и административных помещений.
          </p>
        </div>
      </div>

      {groups.map(group => (
        <section key={group.code} className="zone-section">
          <div className="zone-section-head">
            <span className="zone-code">{group.code}</span>
            <h3>{group.title}</h3>
            <span className="card-sub">{group.zones.length} зон</span>
          </div>

          <div className="zone-grid">
            {group.zones.map(zone => {
              const count = assetsByZone.get(zone.name) ?? 0;
              return (
                <article key={zone.name} className="card zone-card">
                  <div className="zone-head">
                    <span className="zone-dot" aria-hidden="true" />
                    <h4>{zone.name}</h4>
                    {count > 0 && <span className="chip chip-accent">{count} ед.</span>}
                  </div>
                  <p className="zone-purpose">{zone.purpose}</p>
                  <div className="zone-equipment">
                    <Icon name="package" size={14} />
                    <span>{zone.equipment}</span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
