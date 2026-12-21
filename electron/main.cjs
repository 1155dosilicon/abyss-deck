const { app, BrowserWindow, protocol } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ROOT = path.resolve(__dirname, '..');
const SCHEME = 'app';
const HOST = 'abyss-deck';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

// Keep WebAudio ready without extra browser gesture friction
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Register privileged custom protocol so localStorage origin is permanent across binary moves
protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

let mainWindow = null;

function resolveAppFile(requestUrl) {
  const url = new URL(requestUrl);
  let relPath = decodeURIComponent(url.pathname || '/');
  if (relPath === '/' || relPath === '') {
    relPath = '/index.html';
  }
  const normalized = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(APP_ROOT, '.' + normalized);
  if (!fullPath.startsWith(APP_ROOT + path.sep) && fullPath !== APP_ROOT) {
    return null;
  }
  return fullPath;
}

function registerAppProtocol() {
  protocol.handle(SCHEME, async (request) => {
    try {
      const filePath = resolveAppFile(request.url);
      if (!filePath) {
        return new Response('Forbidden', { status: 403 });
      }
      const data = await fs.promises.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
        },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}

function createMainWindow() {
  const startFullscreen = process.argv.includes('--fullscreen');
  const iconPath = path.join(APP_ROOT, 'build', 'icon.png');

  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'Abyss Deck — Crônicas Infinitas',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#09080f',
    autoHideMenuBar: true,
    fullscreen: startFullscreen,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !app.isPackaged,
    },
  });

  win.setMenu(null);

  win.once('ready-to-show', () => {
    win.show();
  });

  // Game keyboard shortcuts: F11 or Alt+Enter toggles fullscreen
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const isAltEnter = input.alt && input.key === 'Enter';
    const isF11 = input.key === 'F11';
    if (isF11 || isAltEnter) {
      event.preventDefault();
      win.setFullScreen(!win.isFullScreen());
    } else if (!app.isPackaged && input.key === 'F12') {
      event.preventDefault();
      win.webContents.toggleDevTools();
    }
  });

  // Keep everything strictly inside the standalone app
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${SCHEME}://${HOST}`)) {
      event.preventDefault();
    }
  });

  win.on('closed', () => {
    mainWindow = null;
  });

  // Forward optional debug query params (e.g. --autostart=map) if provided
  const query = new URLSearchParams();
  for (const arg of process.argv.slice(1)) {
    if (arg.startsWith('--autostart=')) query.set('autostart', arg.slice('--autostart='.length));
    if (arg.startsWith('--hero=')) query.set('hero', arg.slice('--hero='.length));
    if (arg.startsWith('--floor=')) query.set('floor', arg.slice('--floor='.length));
  }
  const qs = query.toString();
  const entryUrl = `${SCHEME}://${HOST}/index.html${qs ? `?${qs}` : ''}`;

  if (process.argv.includes('--smoke-test')) {
    const errors = [];
    win.webContents.on('console-message', (details) => {
      if (details.level === 'error') errors.push(details.message);
    });
    win.webContents.on('did-fail-load', (_e, code, desc) => {
      errors.push(`did-fail-load ${code}: ${desc}`);
    });
    win.webContents.once('did-finish-load', async () => {
      try {
        await new Promise((r) => setTimeout(r, 800));
        const report = await win.webContents.executeJavaScript(`(async () => {
          await document.fonts.ready;
          const fonts = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ':' + f.weight);
          const heroes = document.querySelectorAll('#hero-select-grid > *').length;
          const origin = window.location.origin;
          localStorage.setItem('__smoke_check__', 'ok');
          const storageOk = localStorage.getItem('__smoke_check__') === 'ok';
          localStorage.removeItem('__smoke_check__');
          return { title: document.title, origin, heroes, loadedFonts: [...new Set(fonts)], storageOk };
        })()`);
        console.log('SMOKE_TEST_RESULT:', JSON.stringify({ ...report, errors }));
        app.exit(errors.length === 0 && report.heroes >= 3 && report.storageOk ? 0 : 1);
      } catch (err) {
        console.error('SMOKE_TEST_ERROR:', err);
        app.exit(1);
      }
    });
  }

  win.loadURL(entryUrl);

  mainWindow = win;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    registerAppProtocol();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
