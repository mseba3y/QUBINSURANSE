import { app, BrowserWindow } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createWindow() {
  const win = new BrowserWindow({
    width: 1366,
    height: 768,
    title: "QUBI Insurance Elite 2025",
    backgroundColor: '#0f172a',
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
      // المسار الصحيح لملف preload
      preload: path.join(__dirname, 'preload.cjs')
    }
  });

  win.setMenuBarVisibility(false);
  
  const isPackaged = app.isPackaged;
  
  if (!isPackaged) {
    // في وضع التطوير نستخدم الخادم المحلي
    win.loadURL('http://localhost:5173').catch(() => {
      loadProdFile(win);
    });
  } else {
    // في وضع ملف الـ EXE نستخدم ملفات dist
    loadProdFile(win);
  }

  win.once('ready-to-show', () => {
    win.maximize();
    win.show();
  });
}

function loadProdFile(win) {
    // التأكد من تحميل index.html من مجلد dist المجمع بواسطة Vite
    const indexPath = path.join(__dirname, 'dist', 'index.html');
    win.loadFile(indexPath).catch(err => {
        console.error("Critical: Cannot load index.html", err);
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});