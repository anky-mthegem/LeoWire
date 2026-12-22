import { contextBridge, ipcRenderer } from 'electron';

export interface LeoWireAPI {
  openProject: () => Promise<{ filePath: string; content: string } | null>;
  saveProject: (payload: {
    filePath?: string;
    content: string;
    defaultName?: string;
  }) => Promise<{ filePath: string } | null>;
  saveBinary: (payload: {
    defaultName: string;
    filters: { name: string; extensions: string[] }[];
    base64: string;
  }) => Promise<{ filePath: string } | null>;
  saveText: (payload: {
    defaultName: string;
    filters: { name: string; extensions: string[] }[];
    content: string;
  }) => Promise<{ filePath: string } | null>;
  minimizeWindow: () => Promise<void>;
  maximizeWindow: () => Promise<boolean>;
  closeWindow: () => Promise<void>;
  isWindowMaximized: () => Promise<boolean>;
  selectFolder: () => Promise<string | null>;
  getDefaultWorkingDir: () => Promise<string>;
  openSOP: () => Promise<boolean>;
  onCloseRequested: (cb: () => void) => () => void;
  confirmClose: () => void;
}

const api: LeoWireAPI = {
  openProject: () => ipcRenderer.invoke('file:openProject'),
  saveProject: (payload) => ipcRenderer.invoke('file:saveProject', payload),
  saveBinary: (payload) => ipcRenderer.invoke('file:saveBinary', payload),
  saveText: (payload) => ipcRenderer.invoke('file:saveText', payload),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isWindowMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),
  getDefaultWorkingDir: () => ipcRenderer.invoke('app:getDefaultWorkingDir'),
  openSOP: () => ipcRenderer.invoke('sop:open'),
  onCloseRequested: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('app:requestClose', handler);
    return () => ipcRenderer.removeListener('app:requestClose', handler);
  },
  confirmClose: () => ipcRenderer.send('app:confirmClose'),
};

contextBridge.exposeInMainWorld('leowireAPI', api);
