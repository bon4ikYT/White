const { app, BrowserWindow, ipcMain, session, Menu, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// --- OPTIMIZATIONS ---
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-features', 'CanvasOopRasterization');
// YouTube and video performance optimizations
app.commandLine.appendSwitch('enable-hardware-overlays');
app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder');
app.commandLine.appendSwitch('enable-accelerated-video-decode');
app.commandLine.appendSwitch('enable-accelerated-video-encode');
app.commandLine.appendSwitch('enable-native-gpu-memory-buffers');
app.commandLine.appendSwitch('enable-gpu-memory-buffer-compositor-resources');
app.commandLine.appendSwitch('enable-gpu-memory-buffer-video-frames');
app.commandLine.appendSwitch('enable-features', 'UseSkiaRenderer');
app.commandLine.appendSwitch('enable-features', 'Vulkan');
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('enable-oop-rasterization');
app.commandLine.appendSwitch('enable-webgl-image-chromium');
app.commandLine.appendSwitch('enable-webgl-composite-textures');
app.commandLine.appendSwitch('enable-low-res-tiling');
app.commandLine.appendSwitch('enable-low-end-device-mode');
app.commandLine.appendSwitch('max-gpu-future-frames', '3');

const https = require('https');
const crypto = require('crypto');
const { autoUpdater } = require('electron-updater');

// Configure autoUpdater
autoUpdater.autoDownload = true;
autoUpdater.allowPrerelease = false;

// Auto-update event handlers
autoUpdater.on('update-available', () => {
  if (mainWindow) mainWindow.webContents.send('update-message', 'Update available! Downloading...');
});

autoUpdater.on('update-downloaded', () => {
  if (mainWindow) mainWindow.webContents.send('update-ready');
});

autoUpdater.on('error', (err) => {
  console.error('Update error:', err);
});

app.name = 'White';
if (process.platform === 'win32') {
  app.setAppUserModelId('com.white.browser');
}

let mainWindow;

function escapeHTML(str) {
  if (!str) return '';
  return str.toString()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function setJumpListAsync(recentPages = []) {
  if (process.platform !== 'win32') return;

  const baseArgs = app.isPackaged ? '' : `"${app.getAppPath()}" `;
  const faviconsDir = path.join(app.getPath('userData'), 'favicons');
  if (!fs.existsSync(faviconsDir)) fs.mkdirSync(faviconsDir, { recursive: true });

  const jumpList = [
    {
      type: 'tasks',
      items: [
        {
          type: 'task',
          title: 'New Anonymous Window',
          program: process.execPath,
          arguments: `${baseArgs}--incognito`,
          description: 'Opens a new window in anonymous mode'
        }
      ]
    }
  ];

  if (recentPages.length > 0) {
    const items = [];
    for (const page of recentPages.slice(0, 5)) {
      let iconPath;
      try {
        const domain = new URL(page.url).hostname;
        if (domain) {
          const hash = crypto.createHash('md5').update(domain).digest('hex');
          iconPath = path.join(faviconsDir, `${hash}.ico`);
          
          if (!fs.existsSync(iconPath)) {
            const pngPath = path.join(faviconsDir, `${hash}.png`);
            await new Promise((resolve, reject) => {
              https.get(`https://www.google.com/s2/favicons?domain=${domain}&sz=32`, (res) => {
                if (res.statusCode !== 200) { reject(new Error('Failed')); return; }
                const file = fs.createWriteStream(pngPath);
                res.pipe(file);
                file.on('finish', () => { file.close(); resolve(); });
              }).on('error', reject);
            });
            const pngToIco = await import('png-to-ico');
            const buf = await pngToIco.default(pngPath);
            fs.writeFileSync(iconPath, buf);
            if (fs.existsSync(pngPath)) fs.unlinkSync(pngPath);
          }
        }
      } catch (e) {
        iconPath = undefined;
      }
      
      const item = {
        type: 'task',
        title: page.title || page.url,
        program: process.execPath,
        arguments: `${baseArgs}"${page.url}"`,
        description: page.url
      };
      
      if (iconPath && fs.existsSync(iconPath)) {
        item.iconPath = iconPath;
        item.iconIndex = 0;
      }
      
      items.push(item);
    }
    
    jumpList.push({
      name: 'Recent Pages',
      items: items
    });
  }

  app.setJumpList(jumpList);
}

function createWindow(isIncognito = false, startUrl = null) {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: false,
    transparent: true,
    backgroundColor: '#0f172a',
    title: isIncognito ? 'White (Anonymous)' : 'White',
    icon: nativeImage.createFromPath(path.join(__dirname, 'logo_ext.png')),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: isIncognito ? 'incognito' : 'persist:white-session'
    }
  });

  win.loadFile('index.html');
  
  // Prevent default reload behavior that affects all tabs
  win.webContents.on('before-input-event', (event, input) => {
    if ((input.control && input.key.toLowerCase() === 'r') || input.key === 'F5') {
      // Send signal to renderer to reload only active tab
      win.webContents.send('reload-active-tab');
      event.preventDefault();
    }
  });

  // Catch ALL requests for new windows (PDFs, Prints, Popups) and force them into tabs
  win.webContents.setWindowOpenHandler(({ url }) => {
    win.webContents.send('load-url', url);
    return { action: 'deny' };
  });
  
  app.on('web-contents-created', (event, contents) => {
    if (contents.getType() === 'webview') {
      contents.setWindowOpenHandler(({ url }) => {
        if (mainWindow) {
          mainWindow.webContents.send('load-url', url);
        }
        return { action: 'deny' };
      });
    }
  });

  if (startUrl) {
    win.webContents.on('did-finish-load', () => {
      win.webContents.send('load-url', startUrl);
    });
  }

  win.once('ready-to-show', () => {
    win.show();
  });

  if (!mainWindow) mainWindow = win;

  win.on('closed', function () {
    if (win === mainWindow) mainWindow = null;
  });

  // Handle downloads for this window's session
  const sess = win.webContents.session;
  sess.on('will-download', (event, item, webContents) => {
    const filename = item.getFilename();
    const url = item.getURL();
    const totalBytes = item.getTotalBytes();
    const startTime = Date.now();

    win.webContents.send('download-started', {
      id: startTime,
      name: filename,
      url: url,
      size: totalBytes,
      time: startTime,
      status: 'downloading',
      progress: 0
    });

    item.on('updated', (event, state) => {
      if (state === 'progressing') {
        const received = item.getReceivedBytes();
        const progress = totalBytes > 0 ? (received / totalBytes) * 100 : 0;
        win.webContents.send('download-progress', { id: startTime, progress });
      }
    });

    item.once('done', (event, state) => {
      win.webContents.send('download-done', {
        id: startTime,
        status: state === 'completed' ? 'completed' : 'failed',
        path: item.getSavePath()
      });
    });
  });

  return win;
}

let currentPrivacySettings = { doNotTrack: true, blockTrackers: true };

const FIREFOX_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0';

function isGoogleRelatedUrl(url) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.includes('google.') ||
      host === 'google.com' ||
      host.endsWith('.google.com') ||
      host.includes('youtube.') ||
      host.endsWith('.youtube.com') ||
      host.includes('gstatic.com') ||
      host.includes('googlevideo.com') ||
      host.includes('ggpht.com') ||
      host.includes('googleusercontent.com');
  } catch {
    return /google\.|youtube\.|gstatic\.|googlevideo\./i.test(url);
  }
}

function attachSessionPrivacy(sess) {
  if (!sess || sess._whitePrivacyAttached) return;
  sess._whitePrivacyAttached = true;

  sess.webRequest.onBeforeSendHeaders((details, callback) => {
    const headers = { ...details.requestHeaders };
    if (currentPrivacySettings.doNotTrack) {
      headers['DNT'] = '1';
      headers['Sec-GPC'] = '1';
    } else {
      delete headers['DNT'];
      delete headers['Sec-GPC'];
    }
    if (isGoogleRelatedUrl(details.url)) {
      headers['User-Agent'] = FIREFOX_USER_AGENT;
      delete headers['Sec-CH-UA'];
      delete headers['Sec-CH-UA-Mobile'];
      delete headers['Sec-CH-UA-Platform'];
    }
    callback({ requestHeaders: headers });
  });
}

function applyPrivacySettings() {
  const sessions = [
    session.defaultSession,
    session.fromPartition('persist:white-session'),
    session.fromPartition('incognito'),
    session.fromPartition('white-session-temp')
  ];
  sessions.forEach(attachSessionPrivacy);

  const sess = session.defaultSession;
  // Trackers and Ads
  if (currentPrivacySettings.blockTrackers) {
    const filter = { 
      urls: [
        '*://*.doubleclick.net/*', 
        '*://*.google-analytics.com/*', 
        '*://*.facebook.com/tr*',
        '*://*.googleadservices.com/*', 
        '*://*.googlesyndication.com/*'
      ] 
    };
    sess.webRequest.onBeforeRequest(filter, (details, callback) => {
      callback({ cancel: true });
    });
  } else {
    sess.webRequest.onBeforeRequest(null, (details, callback) => {
      callback({ cancel: false });
    });
  }
}

app.whenReady().then(() => {
  // --- PRIVACY AND ANONYMITY SETTINGS ---
  applyPrivacySettings();
  
  app.setAboutPanelOptions({
    applicationName: 'White',
    applicationVersion: '1.0.0',
    version: '1.0.0',
    copyright: '© 2026 White Browser',
    authors: ['White Team'],
    website: 'https://whitebrowser.ry',
    iconPath: path.join(__dirname, 'logo_ext.png')
  });

  const isIncognito = process.argv.includes('--incognito');
  let startUrl = null;
  
  // Handle launching with a URL from Jump List
  const args = process.argv.slice(1);
  for (const arg of args) {
    if (arg.startsWith('http://') || arg.startsWith('https://')) {
      startUrl = arg;
      break;
    }
  }

  createWindow(isIncognito, startUrl);
  setJumpListAsync();
  Menu.setApplicationMenu(null); // Disable default menu and Ctrl+R full reload

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  // Check for updates after app launch
  if (app.isPackaged) {
    autoUpdater.checkForUpdatesAndNotify();
  }
});

ipcMain.on('window-control', (event, action) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return;
  switch (action) {
    case 'minimize': win.minimize(); break;
    case 'maximize': win.isMaximized() ? win.unmaximize() : win.maximize(); break;
    case 'close': win.close(); break;
  }
});

ipcMain.on('update-recent-items', (event, history) => {
  setJumpListAsync(history);
});

ipcMain.on('open-incognito', () => {
  createWindow(true);
});

ipcMain.on('show-in-folder', (event, filePath) => {
  if (filePath) shell.showItemInFolder(filePath);
});

ipcMain.on('delete-file', (event, filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    try {
      fs.unlinkSync(filePath);
    } catch (e) {
      console.error('Failed to delete file:', e);
    }
  }
});

ipcMain.on('update-privacy', (event, settings) => {
  currentPrivacySettings = settings;
  applyPrivacySettings();
});

ipcMain.on('report-bug', (event, data) => {
  console.log('--- Received report-bug event ---');
  console.log('Data:', data);

  const sendToTelegram = (locStr) => {
    console.log(`Sending to Telegram with location: ${locStr}`);
    const text = `🚨 <b>Automated Bug Report</b>\n\n` +
                 `<b>Site:</b> <code>${escapeHTML(data.url)}</code>\n` +
                 `<b>Error Code:</b> <code>${escapeHTML(data.code)}</code>\n` +
                 `<b>Description:</b> ${escapeHTML(data.desc)}\n` +
                 `<b>User Message:</b> ${escapeHTML(data.message) || 'No message provided'}\n` +
                 `<b>Location:</b> ${escapeHTML(locStr)}`;

    const token = '8975699948:AAEGMeFHaTClFHIUdMmcpEHcKtJurP4tfEU';
    const chatId = '7780673052';
    const apiUrl = `https://api.telegram.org/bot${token}/sendMessage`;
    
    const payload = JSON.stringify({
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML'
    });

    const parsedUrl = new URL(apiUrl);
    const req = https.request({
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'User-Agent': 'White-Browser'
      }
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          console.log('✅ Bug report sent to Telegram successfully');
        } else {
          console.error(`❌ Telegram API error: ${res.statusCode} - ${body}`);
        }
      });
    });

    req.on('error', (e) => {
      console.error('❌ Failed to send bug report to Telegram:', e);
    });

    req.write(payload);
    req.end();
  };

  // Attempt to get IP location with a 3-second timeout
  let ipLookupDone = false;
  const options = {
    headers: { 'User-Agent': 'White-Browser' }
  };

  console.log('Starting IP lookup...');
  const ipLookupRequest = https.get('https://ip-api.com/json/', options, (res) => {
    let raw = '';
    res.on('data', c => raw += c);
    res.on('end', () => {
      if (ipLookupDone) return;
      ipLookupDone = true;
      let locStr = 'Unknown Location';
      try {
        const loc = JSON.parse(raw);
        if (loc.status === 'success') {
          locStr = `${loc.country}, ${loc.city} (IP: ${loc.query})`;
          console.log(`IP lookup success: ${locStr}`);
        } else {
          console.warn('IP lookup API returned failure status');
        }
      } catch (e) {
        console.error('Failed to parse IP lookup response');
      }
      sendToTelegram(locStr);
    });
  });

  ipLookupRequest.on('error', (e) => {
    if (ipLookupDone) return;
    ipLookupDone = true;
    console.error('❌ IP lookup failed:', e.message);
    sendToTelegram('Unknown (Lookup Failed)');
  });

  // Timeout for IP lookup: 3 seconds
  setTimeout(() => {
    if (!ipLookupDone) {
      ipLookupDone = true;
      ipLookupRequest.abort();
      console.warn('⚠️ IP lookup timed out');
      sendToTelegram('Unknown (Timeout)');
    }
  }, 3000);
});
