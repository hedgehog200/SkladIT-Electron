import { contextBridge, ipcRenderer } from 'electron';

const api = {
  getState: () => ipcRenderer.invoke('core:getState'),
  dispatch: (op: string, payload?: unknown) => ipcRenderer.invoke('core:dispatch', op, payload ?? {}),
  check: () => ipcRenderer.invoke('core:check'),
  exportCsv: () => ipcRenderer.invoke('core:exportCsv'),
  info: () => ipcRenderer.invoke('core:info'),
};

export type SkladApi = typeof api;

contextBridge.exposeInMainWorld('api', api);
