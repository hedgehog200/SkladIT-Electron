import type { CheckFinding, ExportResult, OpResult, StateView } from './types';

export interface SkladApi {
  getState(): Promise<StateView>;
  dispatch(op: string, payload?: unknown): Promise<OpResult>;
  check(): Promise<CheckFinding[]>;
  exportCsv(): Promise<ExportResult>;
  info(): Promise<{ dataFile: string; version: string }>;
}

declare global {
  interface Window {
    api: SkladApi;
  }
}

export {};
