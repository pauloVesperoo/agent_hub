import { contextBridge, ipcRenderer } from 'electron';
import type { HubApi, RunMeta } from '../shared/types';

const api: HubApi = {
  listAgents: () => ipcRenderer.invoke('agents:list'),
  saveAgent: (agent) => ipcRenderer.invoke('agents:save', agent),
  deleteAgent: (id) => ipcRenderer.invoke('agents:delete', id),
  runAgent: (id, extra) => ipcRenderer.invoke('agents:run', id, extra),
  draftAgent: (d) => ipcRenderer.invoke('agents:draft', d),
  exportAgent: (id) => ipcRenderer.invoke('agents:export', id),
  importAgents: () => ipcRenderer.invoke('agents:import'),
  searchRuns: (q) => ipcRenderer.invoke('runs:search', q),
  cancelRun: (runId) => ipcRenderer.invoke('runs:cancel', runId),
  listRuns: (agentId) => ipcRenderer.invoke('runs:list', agentId),
  getRun: (id) => ipcRenderer.invoke('runs:get', id),
  updateRun: (id, patch) => ipcRenderer.invoke('runs:update', id, patch),
  deleteRun: (id) => ipcRenderer.invoke('runs:delete', id),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (s) => ipcRenderer.invoke('settings:save', s),
  checkEngine: () => ipcRenderer.invoke('engine:check'),
  appInfo: () => ipcRenderer.invoke('app:info'),
  rebuildApp: () => ipcRenderer.invoke('app:rebuild'),
  onRunEvent: (cb) => {
    const handler = (_e: unknown, m: RunMeta) => cb(m);
    ipcRenderer.on('run:event', handler);
    return () => ipcRenderer.removeListener('run:event', handler);
  },
  onUpdateFailed: (cb) => {
    const handler = (_e: unknown, msg: string) => cb(msg);
    ipcRenderer.on('update:failed', handler);
    return () => ipcRenderer.removeListener('update:failed', handler);
  },
  onNavigate: (cb) => {
    const handler = (_e: unknown, agentId: string) => cb(agentId);
    ipcRenderer.on('navigate', handler);
    return () => ipcRenderer.removeListener('navigate', handler);
  },
};

contextBridge.exposeInMainWorld('hub', api);
