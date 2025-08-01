import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

// حل مشكلة __dirname في ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    fullscreen: true,
    frame: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false
    },
    backgroundColor: '#000000',
    show: false
  });

  mainWindow.loadFile('typing-app.html');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Handle font file selection
  ipcMain.handle('select-font-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: [
        { name: 'Font Files', extensions: ['ttf', 'otf', 'woff', 'woff2'] }
      ]
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const fontPath = result.filePaths[0];
      const fontName = path.basename(fontPath, path.extname(fontPath));
      
      try {
        // Read the font file
        const fontData = fs.readFileSync(fontPath);
        const base64Font = fontData.toString('base64');
        const fontExtension = path.extname(fontPath).toLowerCase();
        
        let mimeType;
        switch (fontExtension) {
          case '.ttf':
            mimeType = 'font/ttf';
            break;
          case '.otf':
            mimeType = 'font/otf';
            break;
          case '.woff':
            mimeType = 'font/woff';
            break;
          case '.woff2':
            mimeType = 'font/woff2';
            break;
          default:
            mimeType = 'font/ttf';
        }

        return {
          success: true,
          fontName,
          fontData: `data:${mimeType};base64,${base64Font}`
        };
      } catch (error) {
        return {
          success: false,
          error: error.message
        };
      }
    }

    return { success: false, canceled: true };
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});