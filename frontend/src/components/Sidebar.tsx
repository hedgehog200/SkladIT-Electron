import React from 'react';
import { TabId } from '../types';
import { Icon, IconName } from './Icon';

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  counts: Partial<Record<TabId, number>>;
  dataFile?: string;
  version?: string;
}

const TABS: Array<{ id: TabId; label: string; icon: IconName }> = [
  { id: 'summary', label: 'Сводка', icon: 'grid' },
  { id: 'equipment', label: 'Оборудование', icon: 'monitor' },
  { id: 'zones', label: 'Зоны склада', icon: 'warehouse' },
  { id: 'consumables', label: 'Расходники', icon: 'package' },
  { id: 'incidents', label: 'Инциденты', icon: 'alert' },
  { id: 'history', label: 'История', icon: 'clock' },
  { id: 'check', label: 'Проверка', icon: 'shield' },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onTabChange, counts, dataFile, version }) => (
  <aside className="sidebar">
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        С
      </span>
      <span className="brand-text">
        <span className="brand-name">Склад ИТ</span>
        <span className="brand-sub">ООО «Смешнявки»</span>
      </span>
    </div>

    <nav className="nav" aria-label="Разделы реестра">
      {TABS.map(tab => {
        const count = counts[tab.id];
        return (
          <button
            key={tab.id}
            type="button"
            className={`nav-item ${activeTab === tab.id ? 'is-active' : ''}`}
            onClick={() => onTabChange(tab.id)}
            aria-current={activeTab === tab.id ? 'page' : undefined}
          >
            <span className="nav-icon">
              <Icon name={tab.icon} size={18} />
            </span>
            <span className="nav-label">{tab.label}</span>
            {count !== undefined && count > 0 && <span className="nav-count">{count}</span>}
          </button>
        );
      })}
    </nav>

    <div className="sidebar-foot">
      <div className="db-note" title={dataFile ?? 'Путь к файлу данных'}>
        <Icon name="database" size={15} />
        <span>{dataFile ? 'sklad.json подключён' : 'Файл данных не найден'}</span>
      </div>
      <div className="version">Версия {version ?? '1.0.0'} · Склад ИТ</div>
    </div>
  </aside>
);
