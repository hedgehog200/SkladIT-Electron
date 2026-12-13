import type { CheckFinding, ExportResult, OpResult, StateView } from './types';

function bridge() {
  if (typeof window === 'undefined' || !window.api) {
    throw new Error('Мост Electron недоступен. Запустите приложение через npm start.');
  }
  return window.api;
}

export const api = {
  getState: (): Promise<StateView> => bridge().getState(),
  dispatch: (op: string, payload?: unknown): Promise<OpResult> => bridge().dispatch(op, payload),
  check: (): Promise<CheckFinding[]> => bridge().check(),
  exportCsv: (): Promise<ExportResult> => bridge().exportCsv(),
  info: (): Promise<{ dataFile: string; version: string }> => bridge().info(),
};
