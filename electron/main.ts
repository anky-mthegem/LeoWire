import { app, BrowserWindow, ipcMain, dialog, Menu, shell } from 'electron';
import path from 'path';
import fs from 'fs/promises';
import { pathToFileURL } from 'url';

let mainWindow: BrowserWindow | null = null;
let allowClose = false;
const approvedSavePaths = new Set<string>();
const MAX_PROJECT_BYTES = 25 * 1024 * 1024;
const MAX_EXPORT_BYTES = 50 * 1024 * 1024;

function resolveSopPath(): string {
  return path.join(
    app.isPackaged ? process.resourcesPath : app.getAppPath(),
    app.isPackaged ? 'sop' : 'docs/sop',
    'index.html'
  );
}

function createWindow() {
  allowClose = false;
  const iconPath = path.join(
    __dirname,
    app.isPackaged ? '../dist/logo.png' : '../public/logo.png'
  );

  app.setName('LeoWire');

  const appMenu = Menu.buildFromTemplate([
    {
      label: 'File',
      submenu: [{ role: 'quit', label: 'Exit LeoWire' }],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'User Manual (SOP)',
          accelerator: 'F1',
          click: () => {
            void shell.openExternal(pathToFileURL(resolveSopPath()).toString());
          },
        },
        {
          label: 'About LeoWire',
          click: () => {
            if (!mainWindow) return;
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'About LeoWire',
              message: 'LeoWire v1.0.0',
              detail:
                'Desktop Electrical CAD & Schematic Engineering Suite\n\nCollaboration by Aman and Mangesh',
              buttons: ['OK'],
            });
          },
        },
      ],
    },
  ]);
  Menu.setApplicationMenu(appMenu);

  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1024,
    minHeight: 700,
    frame: false,
    backgroundColor: '#121417',
    title: 'LeoWire — Electrical CAD',
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isAllowed =
      url.startsWith('file://') ||
      (!app.isPackaged && url.startsWith('http://localhost:5173'));
    if (!isAllowed) {
      event.preventDefault();
    }
  });

  mainWindow.maximize();

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else if (!app.isPackaged && process.argv.includes('--dev')) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('close', (e) => {
    if (!allowClose) {
      e.preventDefault();
      mainWindow?.webContents.send('app:requestClose');
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for .leowire project files and exports
async function getDefaultWorkingDir(): Promise<string> {
  const baseDir =
    process.env.PORTABLE_EXECUTABLE_DIR ||
    (app.isPackaged ? path.dirname(process.execPath) : app.getAppPath());
  const dir = path.join(baseDir, 'working directory');
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

function resolveDefaultDialogPath(
  defaultDir: string,
  defaultName: string | undefined,
  fallback: string
): string {
  const name = typeof defaultName === 'string' && defaultName.trim() ? defaultName.trim() : fallback;
  return path.isAbsolute(name) ? name : path.join(defaultDir, name);
}

ipcMain.handle('app:getDefaultWorkingDir', () => getDefaultWorkingDir());

ipcMain.handle('sop:open', async () => {
  const p = resolveSopPath();
  await shell.openExternal(pathToFileURL(p).toString());
  return true;
});

ipcMain.handle('file:openProject', async () => {
  if (!mainWindow) return null;
  const defaultDir = await getDefaultWorkingDir();
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Open LeoWire Project',
    defaultPath: defaultDir,
    filters: [{ name: 'LeoWire Project', extensions: ['leowire', 'json'] }],
    properties: ['openFile'],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  const filePath = path.resolve(result.filePaths[0]);
  const stat = await fs.stat(filePath);
  if (stat.size > MAX_PROJECT_BYTES) {
    throw new Error(`Project file exceeds maximum allowed size (${MAX_PROJECT_BYTES / (1024 * 1024)} MB).`);
  }
  const content = await fs.readFile(filePath, 'utf-8');
  approvedSavePaths.add(filePath);
  return { filePath, content };
});

ipcMain.handle(
  'file:saveProject',
  async (_event, payload: { filePath?: string; content: string; defaultName?: string }) => {
    if (!mainWindow) return null;
    if (!payload || typeof payload.content !== 'string') {
      throw new Error('Invalid project content.');
    }
    if (Buffer.byteLength(payload.content, 'utf-8') > MAX_PROJECT_BYTES) {
      throw new Error(`Project content exceeds maximum allowed size (${MAX_PROJECT_BYTES / (1024 * 1024)} MB).`);
    }
    let targetPath =
      typeof payload.filePath === 'string' && payload.filePath.trim()
        ? path.resolve(payload.filePath)
        : undefined;
    if (!targetPath || !approvedSavePaths.has(targetPath)) {
      const defaultDir = await getDefaultWorkingDir();
      const result = await dialog.showSaveDialog(mainWindow, {
        title: 'Save LeoWire Project',
        defaultPath: resolveDefaultDialogPath(defaultDir, payload.defaultName, 'project.leowire'),
        filters: [{ name: 'LeoWire Project', extensions: ['leowire'] }],
      });
      if (result.canceled || !result.filePath) return null;
      targetPath = path.resolve(result.filePath);
      approvedSavePaths.add(targetPath);
    }
    await fs.writeFile(targetPath, payload.content, 'utf-8');
    return { filePath: targetPath };
  }
);

ipcMain.handle(
  'file:saveBinary',
  async (
    _event,
    payload: { defaultName: string; filters: { name: string; extensions: string[] }[]; base64: string }
  ) => {
    if (!mainWindow) return null;
    if (!payload || typeof payload.base64 !== 'string') {
      throw new Error('Invalid binary export payload.');
    }
    const buffer = Buffer.from(payload.base64, 'base64');
    if (buffer.byteLength > MAX_EXPORT_BYTES) {
      throw new Error(`Export exceeds maximum allowed size (${MAX_EXPORT_BYTES / (1024 * 1024)} MB).`);
    }
    const defaultDir = await getDefaultWorkingDir();
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export File',
      defaultPath: resolveDefaultDialogPath(defaultDir, payload.defaultName, 'export.bin'),
      filters: Array.isArray(payload.filters) ? payload.filters : [],
    });
    if (result.canceled || !result.filePath) return null;
    await fs.writeFile(result.filePath, buffer);
    return { filePath: result.filePath };
  }
);

ipcMain.handle(
  'file:saveText',
  async (
    _event,
    payload: { defaultName: string; filters: { name: string; extensions: string[] }[]; content: string }
  ) => {
    if (!mainWindow) return null;
    if (!payload || typeof payload.content !== 'string') {
      throw new Error('Invalid text export payload.');
    }
    if (Buffer.byteLength(payload.content, 'utf-8') > MAX_EXPORT_BYTES) {
      throw new Error(`Export exceeds maximum allowed size (${MAX_EXPORT_BYTES / (1024 * 1024)} MB).`);
    }
    const defaultDir = await getDefaultWorkingDir();
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export File',
      defaultPath: resolveDefaultDialogPath(defaultDir, payload.defaultName, 'export.txt'),
      filters: Array.isArray(payload.filters) ? payload.filters : [],
    });
    if (result.canceled || !result.filePath) return null;
    await fs.writeFile(result.filePath, payload.content, 'utf-8');
    return { filePath: result.filePath };
  }
);

// IPC Handlers for custom frameless window controls
ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize();
});

ipcMain.handle('window:maximize', () => {
  if (!mainWindow) return false;
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
  return mainWindow.isMaximized();
});

ipcMain.handle('window:close', () => {
  mainWindow?.close();
});

ipcMain.handle('window:isMaximized', () => {
  return mainWindow?.isMaximized() ?? false;
});

ipcMain.handle('dialog:selectFolder', async () => {
  if (!mainWindow) return null;
  const defaultDir = await getDefaultWorkingDir();
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Project Storage Location',
    defaultPath: defaultDir,
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
});

ipcMain.on('app:confirmClose', () => {
  allowClose = true;
  mainWindow?.close();
});
