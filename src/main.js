const { app, BrowserWindow, ipcMain, clipboard, dialog } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const ICON = path.join(__dirname, 'icon.png');

function createWindow() {
  const win = new BrowserWindow({
    width: 900,
    height: 760,
    minWidth: 560,
    minHeight: 560,
    backgroundColor: '#eef2ee',
    icon: ICON,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  ipcMain.handle('copy', (_event, text) => clipboard.writeText(String(text)));
  ipcMain.handle('save-png', async (event, dataUrl) => {
    const prefix = 'data:image/png;base64,';
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith(prefix)) throw new Error('画像データが不正です。');
    const win = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'グラフを画像形式で保存',
      defaultPath: path.join(app.getPath('pictures'), 'ラップグラフ.png'),
      filters: [{ name: 'PNG画像', extensions: ['png'] }],
    });
    if (canceled || !filePath) return false;
    await fs.promises.writeFile(filePath, Buffer.from(dataUrl.slice(prefix.length), 'base64'));
    return true;
  });
  if (process.platform === 'darwin') app.dock?.setIcon(ICON); // 開発時(npm start)のDockアイコン
  createWindow();
});

// macOSでも、ウィンドウを閉じたらアプリを終了する
app.on('window-all-closed', () => app.quit());
