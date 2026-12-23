
// --- PROFESSIONAL BROWSER ADAPTER ---
// This file acts as a bridge, mocking Electron modules so the web app doesn't crash.

console.log("%c QUBI SYSTEM %c Browser Compatibility Layer Active ", "background: #4f46e5; color: white; padding: 2px 4px; border-radius: 4px;", "color: #4f46e5; font-weight: bold;");

export const ipcRenderer = {
  on: (channel: string, listener: any) => {},
  off: (channel: string, listener: any) => {},
  send: (channel: string, ...args: any[]) => { console.debug(`[Mock IPC Send]: ${channel}`, args); },
  invoke: (channel: string, ...args: any[]) => {
      console.debug(`[Mock IPC Invoke]: ${channel}`, args);
      return Promise.resolve(null);
  },
  removeAllListeners: (channel: string) => {}
};

export const shell = {
  openExternal: (url: string) => window.open(url, '_blank')
};

export const clipboard = {
  writeText: (text: string) => navigator.clipboard.writeText(text),
  readText: () => navigator.clipboard.readText()
};

export const app = {
  getVersion: () => '2.8.8-WEB',
  getPath: () => '',
  isPackaged: false
};

// Mock Node.js 'path' module for browser
export const path = {
  join: (...args: string[]) => args.join('/'),
  dirname: (p: string) => p.substring(0, p.lastIndexOf('/')),
  basename: (p: string) => p.substring(p.lastIndexOf('/') + 1),
  extname: (p: string) => {
    const idx = p.lastIndexOf('.');
    return idx > -1 ? p.substring(idx) : '';
  },
  resolve: (...args: string[]) => args.join('/')
};

// Mock Node.js 'fs' module for browser
export const fs = {
  existsSync: () => false,
  readFileSync: () => '',
  writeFileSync: () => console.warn("FS write not supported in browser"),
  promises: {
    readFile: () => Promise.resolve(''),
    writeFile: () => Promise.resolve()
  }
};

const electronMock = { ipcRenderer, shell, clipboard, app };
export default electronMock;
