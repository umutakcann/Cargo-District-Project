// Cargo District — PC (Electron) ana süreci.
// Oyun, tek dosyalık masaüstü derlemesinden (dist-desktop/index.html) yerel olarak yüklenir; internet gerekmez.
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('node:path');

// Tek örnek: ikinci açılış mevcut pencereyi öne getirir
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: '#112228',
    title: 'Cargo District',
    icon: path.join(__dirname, '..', 'assets', 'icon-only.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: true, // simge durumunda çizim yavaşlar; oyun zaten duraklar ve kaydeder
    },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, '..', 'dist-desktop', 'index.html'));

  // Dış bağlantılar (gizlilik politikası vb.) varsayılan tarayıcıda açılır; uygulama içinde başka sayfaya gidilmez
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) {
      e.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });

  // F11: tam ekran, F12: geliştirici araçları (yalnızca paketlenmemiş geliştirme sürümünde)
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      e.preventDefault();
    } else if (input.key === 'F12' && !app.isPackaged) {
      win.webContents.toggleDevTools();
      e.preventDefault();
    }
  });
}

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
