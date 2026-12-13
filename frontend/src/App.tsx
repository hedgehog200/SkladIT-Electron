import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { RunFn, StateView, TabId } from './types';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { Equipment } from './components/Equipment';
import { Zones } from './components/Zones';
import { Consumables } from './components/Consumables';
import { Incidents } from './components/Incidents';
import { History } from './components/History';
import { Check } from './components/Check';
import { Icon } from './components/Icon';
import { Modal } from './components/Modal';

const TAB_TITLES: Record<TabId, string> = {
  summary: 'Сводка',
  equipment: 'Оборудование',
  zones: 'Зоны склада',
  consumables: 'Расходники',
  incidents: 'Инциденты',
  history: 'История',
  check: 'Проверка',
};

type Toast = { tone: 'ok' | 'error'; text: string } | null;

export default function App() {
  const [state, setState] = useState<StateView | null>(null);
  const [info, setInfo] = useState<{ dataFile: string; version: string } | undefined>();
  const [tab, setTab] = useState<TabId>('summary');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [seedOpen, setSeedOpen] = useState(false);

  const refresh = useCallback(async () => {
    const next = await api.getState();
    setState(next);
    setError(null);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [next, meta] = await Promise.all([api.getState(), api.info()]);
        if (!alive) return;
        setState(next);
        setInfo(meta);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const run: RunFn = useCallback(
    async (op, payload, successMessage) => {
      setBusy(true);
      try {
        const result = await api.dispatch(op, payload);
        if (!result.ok) {
          setToast({ tone: 'error', text: result.error });
          return false;
        }
        await refresh();
        setToast({ tone: 'ok', text: successMessage });
        return true;
      } catch (e) {
        setToast({ tone: 'error', text: e instanceof Error ? e.message : String(e) });
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const handleSeed = async () => {
    setSeedOpen(false);
    await run('seed', {}, 'Демо-данные «Практической работы №14» загружены.');
  };

  const handleExport = async () => {
    try {
      const result = await api.exportCsv();
      if (result.ok) setToast({ tone: 'ok', text: `CSV сохранён: ${result.path}` });
      else if (!result.canceled) setToast({ tone: 'error', text: result.error ?? 'Не удалось сохранить CSV.' });
    } catch (e) {
      setToast({ tone: 'error', text: e instanceof Error ? e.message : String(e) });
    }
  };

  const handleRetry = async () => {
    setLoading(true);
    setError(null);
    try {
      await refresh();
      setInfo(await api.info());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="splash">
        <span className="splash-mark">С</span>
        <h1>Склад ИТ-активов</h1>
        <p>Загружаю реестр ООО «Смешнявки»…</p>
        <span className="splash-bar" />
      </div>
    );
  }

  if (!state) {
    return (
      <div className="splash">
        <span className="splash-mark error">!</span>
        <h1>Не удалось открыть реестр</h1>
        <p className="splash-error">{error ?? 'Неизвестная ошибка'}</p>
        <button type="button" className="btn btn-primary" onClick={() => void handleRetry()}>
          <Icon name="refresh" size={16} />
          Попробовать снова
        </button>
      </div>
    );
  }

  const openIncidents = state.incidents.filter(i => i.status !== 'Решён' && i.status !== 'Закрыт').length;
  const counts: Partial<Record<TabId, number>> = {
    equipment: state.assets.length,
    zones: state.zones.length,
    consumables: state.computed.purchaseCount,
    incidents: openIncidents,
  };

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={tab}
        onTabChange={setTab}
        counts={counts}
        dataFile={info?.dataFile}
        version={info?.version}
      />

      <main className="main">
        <header className="topbar">
          <div className="topbar-titles">
            <span className="eyebrow">Реестр ИТ-активов · склад сборок</span>
            <h1>{TAB_TITLES[tab]}</h1>
          </div>

          <div className="topbar-actions">
            {busy && <span className="busy-dot" title="Сохранение…" />}
            <button type="button" className="btn btn-ghost" onClick={() => setSeedOpen(true)} disabled={busy}>
              <Icon name="bolt" size={16} />
              Демо
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void handleExport()} disabled={busy}>
              <Icon name="download" size={16} />
              CSV
            </button>
          </div>
        </header>

        <div className="content">
          {tab === 'summary' && <Dashboard state={state} onNavigate={setTab} />}
          {tab === 'equipment' && <Equipment state={state} onRun={run} busy={busy} />}
          {tab === 'zones' && <Zones state={state} />}
          {tab === 'consumables' && <Consumables state={state} onRun={run} busy={busy} />}
          {tab === 'incidents' && <Incidents state={state} onRun={run} busy={busy} />}
          {tab === 'history' && <History state={state} />}
          {tab === 'check' && <Check state={state} dataFile={info?.dataFile} />}
        </div>
      </main>

      {toast && (
        <div className={`toast toast-${toast.tone}`} role="status" aria-live="polite">
          <Icon name={toast.tone === 'ok' ? 'check' : 'alert'} size={18} />
          <span>{toast.text}</span>
          <button type="button" className="icon-btn" onClick={() => setToast(null)} aria-label="Скрыть уведомление">
            <Icon name="close" size={15} />
          </button>
        </div>
      )}

      {seedOpen && (
        <Modal
          title="Загрузить демо-данные?"
          subtitle="Данные «Практической работы №14»: 14 позиций ЦУС, 18 зон, 8 расходников, 2 инцидента."
          onClose={() => setSeedOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setSeedOpen(false)}>
                Отмена
              </button>
              <button type="button" className="btn btn-primary" onClick={() => void handleSeed()} disabled={busy}>
                Загрузить
              </button>
            </>
          }
        >
          <p className="form-note">
            Текущий реестр будет заменён эталонным набором. Резервная копия предыдущего файла сохранится рядом как{' '}
            <span className="mono">sklad.json.bak</span>.
          </p>
        </Modal>
      )}
    </div>
  );
}
