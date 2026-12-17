'use strict';

const { app, BrowserWindow, dialog, ipcMain, net, protocol, session } = require('electron');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');

const home = 'engine://app/';
const files = new Map([
  [home, 'index.html'],
  [home + 'styles.css', 'styles.css'],
  [home + 'app.js', 'app.js'],
]);

protocol.registerSchemesAsPrivileged([
  { scheme: 'engine', privileges: { standard: true, secure: true } },
]);

async function makeWindow() {
  const win = new BrowserWindow({
    width: 1100, height: 760, minWidth: 440, minHeight: 520,
    backgroundColor: '#101116',
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      nodeIntegration: false, contextIsolation: true, sandbox: true, webviewTag: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-frame-navigate', event => event.preventDefault());
  await win.loadURL(home);
}

function crash(error) {
  console.error(error);
  app.exit(1);
}

app.whenReady().then(async () => {
  protocol.handle('engine', request => {
    const file = request.method === 'GET' && files.get(request.url);
    return file
      ? net.fetch(pathToFileURL(join(__dirname, 'renderer', file)).href)
      : new Response('Not found', { status: 404 });
  });
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  ipcMain.handle('engine:select-project', async event => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const frame = event.senderFrame;
    if (!win || !frame || frame !== event.sender.mainFrame || frame.url !== home) {
      throw new Error('Unexpected request origin.');
    }
    const result = await dialog.showOpenDialog(win, { title: 'Выбрать папку проекта', properties: ['openDirectory'] });
    return result.canceled ? null : result.filePaths[0];
  });
  await makeWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) makeWindow().catch(crash);
  });
}).catch(crash);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
