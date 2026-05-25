const tabsContainer = document.getElementById('tabs-container');
const viewsContainer = document.getElementById('views-container');
const urlBar = document.getElementById('url-bar');
const backBtn = document.getElementById('back-btn');
const fwdBtn = document.getElementById('fwd-btn');
const reloadBtn = document.getElementById('reload-btn');
const newTabBtn = document.getElementById('new-tab-btn');
const neonModeBtn = document.getElementById('neon-mode-btn');
const historyBtn = document.getElementById('history-btn');
const downloadBtn = document.getElementById('download-btn');
const passwordBtn = document.getElementById('password-btn');
const settingsBtn = document.getElementById('settings-btn');
const suggestionsBox = document.getElementById('search-suggestions');
const mediaBtn = document.getElementById('media-btn');
const mediaPopup = document.getElementById('media-popup');
const mediaList = document.getElementById('media-list');

let audibleTabs = new Set();

function updateMediaPopup() {
  if (audibleTabs.size === 0) {
    mediaBtn.style.display = 'none';
    mediaPopup.classList.add('hidden');
    return;
  }
  
  mediaBtn.style.display = 'flex';
  mediaList.innerHTML = '';
  
  audibleTabs.forEach(id => {
    const tab = tabs[id];
    if (!tab) {
      audibleTabs.delete(id);
      return;
    }
    
    const item = document.createElement('div');
    item.style.cssText = 'background: rgba(255,255,255,0.05); padding: 12px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); display: flex; flex-direction: column; gap: 10px;';
    
    const header = document.createElement('div');
    header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 10px;';
    
    const title = document.createElement('div');
    title.innerHTML = `
      <div class="logo">
        <img src="logo_int.png" alt="Logo" style="width: 24px; height: 24px; border-radius: 6px; margin-right: 12px;"> 
        <span style="font-size: 16px; font-weight: 700; letter-spacing: 0.5px;">White</span>
      </div>
    `;
    title.style.cssText = 'font-size: 13px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-grow: 1; color: #fff;';
    
    const btnGroup = document.createElement('div');
    btnGroup.style.display = 'flex';
    btnGroup.style.gap = '5px';
    
    const muteBtn = document.createElement('button');
    muteBtn.className = 'spice-btn';
    muteBtn.style.cssText = 'background: transparent; border: none; color: #fff; font-size: 18px; cursor: pointer;';
    muteBtn.innerHTML = tab.webview.isAudioMuted() ? '<i class="ph ph-speaker-slash"></i>' : '<i class="ph ph-speaker-high"></i>';
    muteBtn.onclick = () => {
      tab.webview.setAudioMuted(!tab.webview.isAudioMuted());
      muteBtn.innerHTML = tab.webview.isAudioMuted() ? '<i class="ph ph-speaker-slash"></i>' : '<i class="ph ph-speaker-high"></i>';
    };
    
    const playPauseBtn = document.createElement('button');
    playPauseBtn.className = 'spice-btn';
    playPauseBtn.style.cssText = 'background: rgba(255,255,255,0.1); border: none; color: var(--accent-color); font-size: 18px; cursor: pointer; padding: 6px; border-radius: 50%;';
    playPauseBtn.innerHTML = '<i class="ph-fill ph-play-pause"></i>';
    playPauseBtn.onclick = () => {
      tab.webview.executeJavaScript(`
        var media = document.querySelector("video, audio");
        if (media) {
          if (media.paused) media.play();
          else media.pause();
        }
      `);
    };
    
    btnGroup.appendChild(muteBtn);
    btnGroup.appendChild(playPauseBtn);
    
    header.appendChild(title);
    header.appendChild(btnGroup);
    item.appendChild(header);
    mediaList.appendChild(item);
  });
}

mediaBtn.onclick = () => {
  mediaPopup.classList.toggle('hidden');
  updateMediaPopup();
};

window.addEventListener('click', (e) => {
  if (!mediaBtn.contains(e.target) && !mediaPopup.contains(e.target)) {
    mediaPopup.classList.add('hidden');
  }
});

let mouseX = 0;
let mouseY = 0;
window.addEventListener('mousemove', (e) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
  
  if (neonModeActive) {
    createCursorParticle(e.clientX, e.clientY);
  }
});

function createCursorParticle(x, y) {
  const p = document.createElement('div');
  p.className = 'cursor-particle';
  const size = Math.random() * 6 + 2;
  p.style.width = `${size}px`;
  p.style.height = `${size}px`;
  p.style.left = `${x - size/2}px`;
  p.style.top = `${y - size/2}px`;
  document.body.appendChild(p);
  
  setTimeout(() => {
    p.style.transform = `scale(0) translateY(${Math.random() * 20}px)`;
    p.style.opacity = '0';
    setTimeout(() => p.remove(), 600);
  }, 10);
}

let tabIdCounter = 0;
let activeTabId = null;
const tabs = {}; // Store tab data: id -> { tab, webview, title, icon, zoomFactor }

const loadingBar = document.createElement('div');
loadingBar.id = 'global-loading-bar';
viewsContainer.appendChild(loadingBar);

let zoomTimeout = null;
const zoomPopup = document.getElementById('zoom-popup');
const zoomPercent = document.getElementById('zoom-percent');
const zoomInBtn = document.getElementById('zoom-in-btn');
const zoomOutBtn = document.getElementById('zoom-out-btn');
const zoomResetBtn = document.getElementById('zoom-reset-btn');

function showZoomPopup(factor) {
  const percent = Math.round(factor * 100);
  zoomPercent.innerText = `${percent}%`;
  zoomPopup.classList.remove('hidden');
  
  if (zoomTimeout) clearTimeout(zoomTimeout);
  zoomTimeout = setTimeout(() => {
    zoomPopup.classList.add('hidden');
  }, 2000);
}

function adjustZoom(delta) {
  const tab = tabs[activeTabId];
  if (!tab) return;
  
  tab.zoomFactor = Math.max(0.2, Math.min(5.0, (tab.zoomFactor || 1.0) + delta));
  tab.webview.setZoomFactor(tab.zoomFactor);
  showZoomPopup(tab.zoomFactor);
}

function resetZoom() {
  const tab = tabs[activeTabId];
  if (!tab) return;
  tab.zoomFactor = 1.0;
  tab.webview.setZoomFactor(1.0);
  showZoomPopup(1.0);
}

zoomInBtn.onclick = () => adjustZoom(0.1);
zoomOutBtn.onclick = () => adjustZoom(-0.1);
zoomResetBtn.onclick = resetZoom;

const baseUrl = window.location.href.split('#')[0].split('?')[0];
const baseDir = baseUrl.substring(0, baseUrl.lastIndexOf('/') + 1);

const startPageUrl = baseDir + 'start.html';
const FIREFOX_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0';

function isGoogleRelatedUrl(url) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host.includes('google.') ||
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

function applyWebviewUserAgent(webview, url) {
  if (isGoogleRelatedUrl(url)) {
    webview.setAttribute('useragent', FIREFOX_USER_AGENT);
  } else {
    webview.removeAttribute('useragent');
  }
}
const historyPageUrl = baseDir + 'history.html';
const downloadsPageUrl = baseDir + 'downloads.html';
const passwordsPageUrl = baseDir + 'passwords.html';
const settingsPageUrl = baseDir + 'settings.html';

// --- Downloads Logic ---
window.browserAPI.onDownload((type, data) => {
  let downloads = JSON.parse(localStorage.getItem('browser_downloads') || '[]');
  
  if (type === 'started') {
    downloads.unshift(data);
  } else if (type === 'progress') {
    const item = downloads.find(d => d.id === data.id);
    if (item) item.progress = data.progress;
  } else if (type === 'done') {
    const item = downloads.find(d => d.id === data.id);
    if (item) {
      item.status = data.status;
      item.path = data.path;
      item.progress = 100;
    }
  }
  
  localStorage.setItem('browser_downloads', JSON.stringify(downloads));
});

// --- Neon Mode Persistence ---
let neonModeActive = localStorage.getItem('neonMode') === 'true';
if (neonModeActive) {
  document.body.classList.add('neon-mode');
  document.body.style.background = '#000000';
}

// --- Theme & Language Settings ---
function applySettings() {
  const saved = JSON.parse(localStorage.getItem('white_settings') || '{}');
  const lang = saved.lang || 'en';
  const t = translations[lang] || translations.en;

  // Apply UI translations
  urlBar.placeholder = t.searchPlaceholder;
  historyBtn.title = t.history;
  downloadBtn.title = t.downloads;
  passwordBtn.title = t.passwords;
  settingsBtn.title = t.settings;
  neonModeBtn.title = t.hackerMode;
  newTabBtn.title = t.newTab;
  backBtn.title = t.back || 'Back';
  fwdBtn.title = t.forward || 'Forward';
  reloadBtn.title = t.reload || 'Reload';

  const menuLabels = [
    ['update-btn', t.updateTitle || "What's New"],
    ['incognito-btn', 'Anonymous Window'],
    ['history-btn', t.history],
    ['download-btn', t.downloads],
    ['password-btn', t.passwords],
    ['settings-btn', t.settings],
    ['neon-mode-btn', t.hackerMode]
  ];
  menuLabels.forEach(([id, label]) => {
    const btn = document.getElementById(id);
    if (!btn || !label) return;
    btn.title = label;
    const span = btn.querySelector('span');
    if (span) span.textContent = label;
  });

  // Apply update modal translations
  const updateTitle = document.getElementById('update-title');
  if (updateTitle) {
    updateTitle.innerText = t.updateTitle;
    document.getElementById('update-section-design').innerText = t.updateSectionDesign;
    document.getElementById('update-design-1').innerText = t.updateDesign1;
    document.getElementById('update-design-2').innerText = t.updateDesign2;
    document.getElementById('update-design-3').innerText = t.updateDesign3;
    document.getElementById('update-section-privacy').innerText = t.updateSectionPrivacy;
    document.getElementById('update-privacy-1').innerText = t.updatePrivacy1;
    document.getElementById('update-privacy-2').innerText = t.updatePrivacy2;
    document.getElementById('close-update-btn').innerText = t.updateClose;
  }

  const themeColorValue = saved.themeColor || '#0a0e1a';
  const neonColorValue = saved.neonColor || '#00ff00';

  if (neonModeActive) {
    document.documentElement.style.setProperty('--toolbar-bg', '#000000');
    document.documentElement.style.setProperty('--tabbar-bg', '#000000');
    document.documentElement.style.setProperty('--titlebar-bg', '#000000');
    document.body.style.background = '#000000';
  } else if (saved.themeColor) {
    const bgColor = adjustBrightness(themeColorValue, -20);
    const btnColor = adjustBrightness(themeColorValue, 50);
    const secondaryTextColor = adjustBrightness(themeColorValue, 35);
    
    // Determine primary text color based on background
    const primaryTextColor = getContrastColor(bgColor);

    document.documentElement.style.setProperty('--bg-color', bgColor);
    document.documentElement.style.setProperty('--text-color', primaryTextColor);
    document.documentElement.style.setProperty('--accent-color', btnColor);
    document.documentElement.style.setProperty('--secondary-text', secondaryTextColor);
    document.documentElement.style.setProperty('--accent-hover', adjustBrightness(themeColorValue, 60));
    
    // STRICT UNIFICATION: All bars must match the background to remove stripes
    document.documentElement.style.setProperty('--toolbar-bg', bgColor);
    document.documentElement.style.setProperty('--tabbar-bg', bgColor);
    document.documentElement.style.setProperty('--titlebar-bg', bgColor);
  }
  
  document.documentElement.style.setProperty('--neon-accent', neonColorValue);
  // Update neon-mode CSS variables dynamically
  let style = document.getElementById('dynamic-neon-style');
  if (!style) {
    style = document.createElement('style');
    style.id = 'dynamic-neon-style';
    document.head.appendChild(style);
  }
  
  style.textContent = `
    body.neon-mode {
      --glass-border: ${neonColorValue};
      --text-color: ${neonColorValue};
      --accent-color: ${neonColorValue};
      --accent-hover: ${neonColorValue};
      --tab-bg: ${neonColorValue}0d;
      --tab-active: ${neonColorValue}26;
      --toolbar-bg: #000000;
      --tabbar-bg: #000000;
      --titlebar-bg: #000000;
      --input-bg: #0a0a0a;
      --bg-color: #000000;
      --neon-glow: 0 0 10px ${neonColorValue}80, 0 0 20px ${neonColorValue}4d;
    }
  `;

  // Sync language to start page webviews
  syncLanguageToAllWebviews();
}

// Helper to adjust brightness of hex colors
function adjustBrightness(hex, percent) {
  try {
    hex = hex.replace(/^#/, '');
    if (hex.length === 3) hex = hex.split('').map(s => s + s).join('');
    
    let r = parseInt(hex.substring(0, 2), 16);
    let g = parseInt(hex.substring(2, 4), 16);
    let b = parseInt(hex.substring(4, 6), 16);

    if (percent > 0) {
      // Lighten: Move towards white (255, 255, 255)
      const factor = percent / 100;
      r = Math.min(255, Math.floor(r + (255 - r) * factor));
      g = Math.min(255, Math.floor(g + (255 - g) * factor));
      b = Math.min(255, Math.floor(b + (255 - b) * factor));
    } else {
      // Darken: Move towards black (0, 0, 0)
      const factor = 1 + (percent / 100); // e.g. -10% becomes 0.9
      r = Math.max(0, Math.floor(r * factor));
      g = Math.max(0, Math.floor(g * factor));
      b = Math.max(0, Math.floor(b * factor));
    }

    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  } catch (e) {
    return hex;
  }
}

function getContrastColor(hex) {
  hex = hex.replace(/^#/, '');
  if (hex.length === 3) hex = hex.split('').map(s => s + s).join('');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
  return (yiq >= 128) ? '#1a1a2e' : '#ffffff';
}

function syncLanguageToAllWebviews() {
  const saved = JSON.parse(localStorage.getItem('white_settings') || '{}');
  const lang = saved.lang || 'en';
  
  Object.values(tabs).forEach(t => {
    try {
      const url = typeof t.webview.getURL === 'function' ? t.webview.getURL() : t.webview.src;
      if (url && url.includes('start.html')) {
        t.webview.executeJavaScript(`
          if (window.translations) {
            const t = translations["${lang}"] || translations.en;
            document.getElementById('search-input').placeholder = t.searchStart;
            document.querySelector('#customize-panel h3').innerText = t.customizeStart;
            document.querySelector('#customize-panel label:nth-of-type(1)').childNodes[0].textContent = t.bgColor + ' ';
            document.querySelector('#customize-panel label:nth-of-type(2)').childNodes[0].textContent = t.bgImage + ' ';
            document.querySelector('#customize-panel label:nth-of-type(3)').childNodes[1].textContent = ' ' + t.showParticles;
            document.getElementById('start-save-btn').innerText = t.apply;
          }
        `);
      }
    } catch(e) {}
  });
}

  try {
    applySettings();
  } catch (e) {
    console.error("Failed to apply settings:", e);
  }

// --- Search Engine ---
function getSearchUrl(query) {
  const saved = JSON.parse(localStorage.getItem('white_settings') || '{}');
  const engine = saved.searchEngine || 'google';
  const map = {
    google: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
    bing: `https://www.bing.com/search?q=${encodeURIComponent(query)}`,
    yandex: `https://yandex.ru/search/?text=${encodeURIComponent(query)}`,
    duckduckgo: `https://duckduckgo.com/?q=${encodeURIComponent(query)}`
  };
  return map[engine] || map.google;
}

// --- Search Suggestions Logic ---
async function fetchSuggestions(query) {
  if (!query || query.length < 2) {
    suggestionsBox.classList.add('hidden');
    return;
  }
  
  try {
    // Use Google's autocomplete API (JSONP/JSON hack)
    const response = await fetch(`https://suggestqueries.google.com/complete/search?client=chrome&q=${encodeURIComponent(query)}`);
    const data = await response.json();
    const suggestions = data[1];
    
    if (suggestions.length > 0) {
      suggestionsBox.innerHTML = '';
      suggestions.slice(0, 8).forEach(s => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        item.innerHTML = `<i class="ph ph-magnifying-glass"></i><span>${s}</span>`;
        item.onclick = () => {
          const url = getSearchUrl(s);
          const wv = getActiveWebview();
          if (wv) wv.src = url;
          suggestionsBox.classList.add('hidden');
          urlBar.value = s;
        };
        suggestionsBox.appendChild(item);
      });
      suggestionsBox.classList.remove('hidden');
    } else {
      suggestionsBox.classList.add('hidden');
    }
  } catch (e) {
    suggestionsBox.classList.add('hidden');
  }
}

// --- Context Menu Logic ---
let currentMenu = null;
let menuOverlay = null;

function hideContextMenu() {
  if (currentMenu) {
    currentMenu.remove();
    currentMenu = null;
  }
  if (menuOverlay) {
    menuOverlay.remove();
    menuOverlay = null;
  }
}

function showContextMenu(x, y, items) {
  // Disable context menu on system pages
  const activeTab = Object.values(tabs).find(t => t.active);
  if (activeTab && activeTab.url && activeTab.url.startsWith('file://')) {
    return;
  }
  
  hideContextMenu();
  
  // Create transparent overlay to catch clicks outside (even over webviews)
  menuOverlay = document.createElement('div');
  menuOverlay.style.position = 'fixed';
  menuOverlay.style.top = '0';
  menuOverlay.style.left = '0';
  menuOverlay.style.width = '100%';
  menuOverlay.style.height = '100%';
  menuOverlay.style.zIndex = '10001';
  menuOverlay.style.background = 'transparent';
  menuOverlay.onmousedown = () => hideContextMenu();
  menuOverlay.oncontextmenu = (e) => { e.preventDefault(); hideContextMenu(); };
  document.body.appendChild(menuOverlay);

  const menu = document.createElement('div');
  menu.className = 'context-menu';
  menu.style.zIndex = '10002';
  menu.style.left = `${x + 2}px`;
  menu.style.top = `${y + 2}px`;
  
  items.forEach(item => {
    if (item.type === 'divider') {
      const div = document.createElement('div');
      div.className = 'menu-divider';
      menu.appendChild(div);
    } else {
      const el = document.createElement('div');
      el.className = 'menu-item';
      el.innerHTML = `
        <div class="menu-item-left">
          <i class="${item.icon}"></i>
          <span>${item.label}</span>
        </div>
        ${item.shortcut ? `<span class="menu-shortcut">${item.shortcut}</span>` : ''}
      `;
      el.onclick = () => {
        item.action();
        hideContextMenu();
      };
      menu.appendChild(el);
    }
  });
  
  document.body.appendChild(menu);
  currentMenu = menu;
  
  // Reposition if out of bounds
  const rect = menu.getBoundingClientRect();
  if (rect.right > window.innerWidth) menu.style.left = `${window.innerWidth - rect.width - 10}px`;
  if (rect.bottom > window.innerHeight) menu.style.top = `${window.innerHeight - rect.height - 10}px`;
}

// document.addEventListener('mousedown', ...) is now handled by the overlay
window.addEventListener('blur', () => hideContextMenu());

// Window Controls
document.getElementById('min-btn').addEventListener('click', () => window.browserAPI.windowControl('minimize'));
document.getElementById('max-btn').addEventListener('click', () => window.browserAPI.windowControl('maximize'));
document.getElementById('close-btn').addEventListener('click', () => {
  saveTabState();
  window.browserAPI.windowControl('close');
});

// Sync neon mode and color to ALL start-page webviews
function syncNeonToAllWebviews() {
  const saved = JSON.parse(localStorage.getItem('white_settings') || '{}');
  const neonColor = saved.neonColor || '#00ff00';
  
  Object.values(tabs).forEach(t => {
    try {
      const url = typeof t.webview.getURL === 'function' ? t.webview.getURL() : t.webview.src;
      if (url && url.includes('start.html')) {
        if (neonModeActive) {
          t.webview.executeJavaScript(`
            document.body.classList.add("neon-mode");
            window.neonAccent = "${neonColor}";
            // Update any dynamic styles inside the start page if needed
          `);
        } else {
          t.webview.executeJavaScript('document.body.classList.remove("neon-mode");');
        }
      }
    } catch(e) {}
  });
}

// --- Tab Restoration ---
function saveTabState() {
  const settings = JSON.parse(localStorage.getItem('white_settings') || '{}');
  const allState = Object.values(tabs).map(t => ({
    url: typeof t.webview.getURL === 'function' ? t.webview.getURL() : t.webview.src,
    pinned: t.tab.classList.contains('pinned')
  }));
  
  if (settings.saveTabs === false) {
    const pinnedOnly = allState.filter(s => s.pinned);
    localStorage.setItem('browser_tabs_state', JSON.stringify(pinnedOnly));
  } else {
    localStorage.setItem('browser_tabs_state', JSON.stringify(allState));
  }
}

// Create a new tab
function createTab(url = startPageUrl, isRestoring = false) {
  // If url is a directory or empty, use startPageUrl
  if (!url || url === "" || (url.startsWith('file://') && url.endsWith('/') && !url.includes('start.html'))) {
    url = startPageUrl;
  }
  const tabId = `tab-${tabIdCounter++}`;

  const settings = JSON.parse(localStorage.getItem('white_settings') || '{}');
  const partition = (settings.enableCookies !== false) ? 'persist:white-session' : 'white-session-temp';

  // 1. Create Tab Element
  const tabEl = document.createElement('div');
  tabEl.className = 'tab';
  tabEl.id = tabId;
  
  const titleEl = document.createElement('div');
  titleEl.className = 'tab-title';
  titleEl.innerText = 'New Tab';
  
  const iconEl = document.createElement('i');
  iconEl.className = 'ph ph-globe tab-icon';
  
  const closeBtn = document.createElement('button');
  closeBtn.className = 'tab-close';
  closeBtn.innerHTML = '<i class="ph ph-x"></i>';
  
  tabEl.appendChild(iconEl);
  tabEl.appendChild(titleEl);
  tabEl.appendChild(closeBtn);
  tabsContainer.appendChild(tabEl);

  // 2. Create Webview Element
  const webview = document.createElement('webview');
  webview.preload = window.location.href.replace('index.html', 'webview-preload.js');
  webview.src = url;
  webview.id = `view-${tabId}`;
  webview.className = 'hidden';
  webview.setAttribute('partition', partition);
  webview.setAttribute('allowpopups', '');
  applyWebviewUserAgent(webview, url);
  viewsContainer.appendChild(webview);

  // 3. Store reference
  tabs[tabId] = { tab: tabEl, webview: webview, title: titleEl, icon: iconEl };

  // 4. Event Listeners for Tab
  tabEl.addEventListener('click', () => activateTab(tabId));
  
  tabEl.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const lang = (JSON.parse(localStorage.getItem('white_settings') || '{}')).lang || 'en';
    const t = translations[lang] || translations.en;
    
    showContextMenu(e.clientX, e.clientY, [
      { label: t.reload, icon: 'ph ph-arrows-clockwise', action: () => webview.reload() },
      { label: t.duplicate, icon: 'ph ph-copy', action: () => createTab(webview.getURL()) },
      { label: t.pinTab, icon: 'ph ph-push-pin', action: () => {
        tabEl.classList.toggle('pinned');
        saveTabState();
      }},
      { type: 'divider' },
      { label: t.close, icon: 'ph ph-x', shortcut: 'Ctrl+W', action: () => closeTab(tabId) },
      { label: t.closeOthers, icon: 'ph ph-minus-circle', action: () => {
        Object.keys(tabs).forEach(id => { if(id !== tabId) closeTab(id); });
      }},
    ]);
  });
  
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closeTab(tabId);
    saveTabState();
  });

  // 5. Event Listeners for Webview
  webview.addEventListener('ipc-message', (e) => {
    if (e.channel === 'password-submitted') {
      handlePasswordSubmission(e.args[0]);
    } else if (e.channel === 'page-ready-for-autofill') {
      handleAutoFillRequest(webview, e.args[0].domain);
    } else if (e.channel === 'zoom') {
      const direction = e.args[0];
      const currentZoom = webview.getZoomFactor();
      let newZoom = currentZoom;
      if (direction === 'in') {
        newZoom = Math.min(currentZoom + 0.1, 3.0);
      } else {
        newZoom = Math.max(currentZoom - 0.1, 0.2);
      }
      webview.setZoomFactor(newZoom);
    } else if (e.channel === 'report-bug') {
      window.browserAPI.reportBug(e.args[0]);
    }
  });

  webview.addEventListener('did-start-loading', () => {
    tabs[tabId].icon.className = 'ph ph-spinner ph-spin tab-icon';
    if (activeTabId === tabId) {
      loadingBar.classList.add('active');
      tabs[tabId].title.innerText = 'Loading...';
    }
  });

  webview.addEventListener('did-navigate', () => {
    onWebviewNavigate(tabId);
  });
  
  webview.addEventListener('did-navigate-in-page', () => {
    onWebviewNavigate(tabId);
  });

  webview.addEventListener('did-stop-loading', () => {
    tabs[tabId].icon.className = 'ph ph-globe tab-icon';
    
    const title = webview.getTitle() || 'New Tab';
    const currentUrl = webview.getURL();
    tabs[tabId].title.innerText = title;
    if (activeTabId === tabId) {
      loadingBar.classList.remove('active');
      updateUrlBar(currentUrl);
    }
    
    // Save history
    if (currentUrl && !currentUrl.includes('start.html') && !currentUrl.includes('history.html') && !currentUrl.includes('settings.html') && !currentUrl.includes('downloads.html') && !currentUrl.includes('passwords.html')) {
      let history = JSON.parse(localStorage.getItem('browser_history') || '[]');
      if (history.length === 0 || history[0].url !== currentUrl) {
        history.unshift({ url: currentUrl, title: title, time: Date.now() });
        if (history.length > 200) history.pop();
        localStorage.setItem('browser_history', JSON.stringify(history));
        
        // Update Windows Jump List Recent items (Top 5)
        window.browserAPI.updateRecentItems(history.slice(0, 5));
      }
    }

    // Re-apply settings after navigating to settings page
    if (currentUrl && currentUrl.includes('settings.html')) {
      // Nothing needed - settings page manages its own localStorage
    }
  });

  webview.addEventListener('did-fail-load', (e) => {
    // Ignore aborted requests (e.g. user clicked another link before it finished)
    if (e.errorCode === -3) return;

    tabs[tabId].icon.className = 'ph ph-globe tab-icon';
    if (activeTabId === tabId) {
      loadingBar.classList.remove('active');
    }

    // Redirect to local error page with query params
    const errUrl = new URL('error.html', window.location.href).href + `?url=${encodeURIComponent(e.validatedURL)}&code=${e.errorCode}&desc=${encodeURIComponent(e.errorDescription)}`;
    webview.loadURL(errUrl);
  });

  webview.addEventListener('media-started-playing', () => {
    audibleTabs.add(tabId);
    updateMediaPopup();
  });
  
  webview.addEventListener('media-paused', () => {
    audibleTabs.delete(tabId);
    updateMediaPopup();
  });

  let ytClickCounter = 0;
  let ytClickTimeout = null;

  webview.addEventListener('context-menu', (e) => {
    const params = e.params;
    const currentUrl = webview.getURL();
    const isSystemPage = currentUrl.startsWith('file://') && (
      currentUrl.includes('start.html') || 
      currentUrl.includes('history.html') || 
      currentUrl.includes('downloads.html') || 
      currentUrl.includes('passwords.html') || 
      currentUrl.endsWith('settings.html')
    );

    if (isSystemPage) return; // Don't show custom context menu on system pages

    const isYouTube = currentUrl.includes('youtube.com');
    const isVideo = params.mediaType === 'video' || (isYouTube && params.mediaType === 'none' && !params.linkURL && !params.hasImageContents);

    // YouTube double-click logic
    if (isYouTube && isVideo) {
      ytClickCounter++;
      if (ytClickCounter < 2) {
        // Let YouTube show its own menu on first click
        if (ytClickTimeout) clearTimeout(ytClickTimeout);
        ytClickTimeout = setTimeout(() => { ytClickCounter = 0; }, 1000);
        return;
      }
      // Reset counter after second click
      ytClickCounter = 0;
    }
    const lang = (JSON.parse(localStorage.getItem('white_settings') || '{}')).lang || 'en';
    const t = translations[lang] || translations.en;
    const items = [];
    
    if (params.linkURL) {
      items.push({ label: t.openInNewTab, icon: 'ph ph-plus', action: () => createTab(params.linkURL) });
      items.push({ label: t.copyLink, icon: 'ph ph-copy', action: () => navigator.clipboard.writeText(params.linkURL) });
      items.push({ type: 'divider' });
    }
    
    if (params.hasImageContents) {
      items.push({ label: t.openImage, icon: 'ph ph-image', action: () => createTab(params.srcURL) });
      items.push({ label: t.copyImageUrl, icon: 'ph ph-link-simple', action: () => navigator.clipboard.writeText(params.srcURL) });
      items.push({ type: 'divider' });
    }

    if (params.selectionText) {
      items.push({ label: t.copy, icon: 'ph ph-copy', shortcut: 'Ctrl+C', action: () => webview.copy() });
      items.push({ label: `${t.searchGoogle} "${params.selectionText.substring(0, 15)}..."`, icon: 'ph ph-magnifying-glass', action: () => createTab(`https://google.com/search?q=${encodeURIComponent(params.selectionText)}`) });
      items.push({ type: 'divider' });
    }

    if (isVideo) {
      items.push({ label: t.loop, icon: 'ph ph-arrows-clockwise', action: () => webview.executeJavaScript('const v = document.querySelector("video"); if(v) v.loop = !v.loop') });
      items.push({ label: t.showControls, icon: 'ph ph-sliders-horizontal', action: () => webview.executeJavaScript('const v = document.querySelector("video"); if(v) v.controls = true') });
      const videoSrc = params.srcURL || '';
      if (videoSrc) {
        items.push({ label: t.openVideoNewTab, icon: 'ph ph-arrow-square-out', action: () => createTab(videoSrc) });
        items.push({ label: t.copyVideoUrl, icon: 'ph ph-link', action: () => navigator.clipboard.writeText(videoSrc) });
      }
      items.push({ label: t.pictureInPicture, icon: 'ph ph-picture-in-picture', action: () => webview.executeJavaScript('const v = document.querySelector("video"); if(v) v.requestPictureInPicture()') });
      items.push({ type: 'divider' });
    }

    // Default items
    items.push({ label: t.back, icon: 'ph ph-caret-left', shortcut: 'Alt+←', action: () => webview.goBack() });
    items.push({ label: t.forward, icon: 'ph ph-caret-right', shortcut: 'Alt+→', action: () => webview.goForward() });
    items.push({ label: t.reload, icon: 'ph ph-arrows-clockwise', shortcut: 'Ctrl+R', action: () => webview.reload() });
    items.push({ type: 'divider' });
    items.push({ label: t.print, icon: 'ph ph-printer', shortcut: 'Ctrl+P', action: () => {
      hideContextMenu();
      webview.executeJavaScript('window.print()');
    }});
    items.push({ label: t.viewSource, icon: 'ph ph-code', shortcut: 'Ctrl+U', action: () => createTab(`view-source:${webview.getURL()}`) });
    items.push({ label: t.inspect, icon: 'ph ph-terminal-window', action: () => webview.inspectElement(params.x, params.y) });

    // Use precise mouse coordinates tracked globally
    showContextMenu(mouseX, mouseY, items);
  });

  // Zoom management
  webview.zoomFactor = 1.0;

  // Global Shortcuts & Mouse Buttons (per webview)
  webview.addEventListener('keydown', (e) => {
    // Reload
    if ((e.ctrlKey && e.key === 'r') || e.key === 'F5') {
      webview.reload();
    }
    // Zoom
    if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
      e.preventDefault();
      adjustZoom(0.1);
    }
    if (e.ctrlKey && e.key === '-') {
      e.preventDefault();
      adjustZoom(-0.1);
    }
    if (e.ctrlKey && e.key === '0') {
      e.preventDefault();
      resetZoom();
    }
  });

  // Mouse side buttons for navigation
  webview.addEventListener('mouseup', (e) => {
    if (e.button === 3) { // Back
      webview.goBack();
    } else if (e.button === 4) { // Forward
      webview.goForward();
    }
  });

  // When start page loads, sync neon mode
  webview.addEventListener('dom-ready', () => {
    try {
      const url = typeof webview.getURL === 'function' ? webview.getURL() : webview.src;
      if (url && url.includes('start.html')) {
        if (neonModeActive) {
          webview.executeJavaScript('document.body.classList.add("neon-mode");');
        } else {
          webview.executeJavaScript('document.body.classList.remove("neon-mode");');
        }
      }
    } catch(e) {}
  });

  webview.addEventListener('page-title-updated', (e) => {
    tabs[tabId].title.innerText = e.title;
  });

  webview.addEventListener('will-navigate', (e) => {
    applyWebviewUserAgent(webview, e.url);
    if (activeTabId === tabId) updateUrlBar(e.url);
    saveTabState();
  });

  webview.addEventListener('did-navigate', (e) => {
    applyWebviewUserAgent(webview, e.url);
    saveTabState();
    if (activeTabId === tabId) updateUrlBar(e.url);
  });

  webview.addEventListener('did-navigate-in-page', (e) => {
    applyWebviewUserAgent(webview, e.url);
    saveTabState();
    if (activeTabId === tabId) updateUrlBar(e.url);
  });

  webview.addEventListener('new-window', (e) => {
    e.preventDefault();
    createTab(e.url);
  });

  // Activate the new tab
  if (!isRestoring) activateTab(tabId);
  return tabId;
}

let pendingActivateId = null;

function activateTab(tabId) {
  if (!tabs[tabId]) return;
  pendingActivateId = tabId;
  requestAnimationFrame(() => {
    if (pendingActivateId !== tabId) return;
    pendingActivateId = null;
    doActivateTab(tabId);
  });
}

function doActivateTab(tabId) {
  if (!tabs[tabId]) return;

  Object.keys(tabs).forEach(id => {
    const t = tabs[id];
    const isActive = id === tabId;
    t.tab.classList.toggle('active', isActive);
    t.webview.classList.toggle('hidden', !isActive);
  });

  activeTabId = tabId;

  const webview = tabs[tabId].webview;
  let url = '';
  try {
    url = typeof webview.getURL === 'function' ? webview.getURL() : webview.src;
  } catch {
    url = webview.src || '';
  }
  updateUrlBar(url);

  if (webview.isLoading && webview.isLoading()) {
    loadingBar.classList.add('active');
  } else {
    loadingBar.classList.remove('active');
  }

  tabs[tabId].tab.scrollIntoView({ behavior: 'smooth', inline: 'nearest' });
}

function closeTab(tabId) {
  const tabData = tabs[tabId];
  if (!tabData) return;

  // Remove elements
  tabData.tab.remove();
  tabData.webview.remove();
  delete tabs[tabId];
  
  audibleTabs.delete(tabId);
  updateMediaPopup();

  // If we closed the active tab, switch to another one
  if (activeTabId === tabId) {
    const remainingTabs = Object.keys(tabs);
    if (remainingTabs.length > 0) {
      activateTab(remainingTabs[remainingTabs.length - 1]);
    } else {
      createTab(startPageUrl);
    }
  }
  saveTabState();
}

function openOrSwitchToTab(url) {
  if (!url) return createTab();
  
  // Find if a tab with this URL is already open
  const existingTabId = Object.keys(tabs).find(id => {
    const wv = tabs[id].webview;
    const currentUrl = typeof wv.getURL === 'function' ? wv.getURL() : '';
    return wv.src === url || currentUrl === url;
  });

  if (existingTabId) {
    activateTab(existingTabId);
  } else {
    createTab(url);
  }
}

function updateUrlBar(url) {
  if (!url) return;
  
  // Hide internal pages and local directory paths
  const isInternal = url.includes('start.html') || 
                     url.includes('settings.html') || 
                     url.includes('history.html') || 
                     url.includes('downloads.html') ||
                     url.includes('passwords.html');
                     
  const isDirectory = url.startsWith('file://') && url.endsWith('/') && !url.includes('start.html');

  if (isInternal || isDirectory) {
    urlBar.value = '';
  } else {
    // If it's a local file but not internal, maybe show a simplified name or nothing
    if (url.startsWith('file://')) {
      urlBar.value = url.substring(url.lastIndexOf('/') + 1);
    } else {
      urlBar.value = url;
    }
  }
}

function getActiveWebview() {
  if (!activeTabId || !tabs[activeTabId]) return null;
  return tabs[activeTabId].webview;
}

// Toolbar overflow menu (three dots)
const toolbarMenuBtn = document.getElementById('toolbar-menu-btn');
const toolbarMenu = document.getElementById('toolbar-menu');

function closeToolbarMenu() {
  toolbarMenu?.classList.add('hidden');
}

toolbarMenuBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  toolbarMenu?.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
  if (!toolbarMenu?.contains(e.target) && e.target !== toolbarMenuBtn) {
    closeToolbarMenu();
  }
});

toolbarMenu?.querySelectorAll('.toolbar-menu-item').forEach(item => {
  item.addEventListener('click', () => closeToolbarMenu());
});

// Navigation Controls
newTabBtn.addEventListener('click', () => createTab());
historyBtn.addEventListener('click', () => openOrSwitchToTab(historyPageUrl));
downloadBtn.addEventListener('click', () => openOrSwitchToTab(downloadsPageUrl));
passwordBtn.addEventListener('click', () => openOrSwitchToTab(passwordsPageUrl));
settingsBtn.addEventListener('click', () => openOrSwitchToTab(settingsPageUrl));
document.getElementById('update-btn').onclick = () => {
  document.getElementById('update-modal').classList.remove('hidden');
};

document.getElementById('incognito-btn').onclick = () => {
  if (window.browserAPI && window.browserAPI.openIncognito) {
    window.browserAPI.openIncognito();
  }
};

document.getElementById('close-update-btn').onclick = () => {
  document.getElementById('update-modal').classList.add('hidden');
  localStorage.setItem('white_version', '1.1.0');
};

// Auto-show update modal for new version
window.addEventListener('load', () => {
  const lastSeen = localStorage.getItem('white_version');
  if (lastSeen !== '1.1.0') {
    setTimeout(() => {
      document.getElementById('update-modal').classList.remove('hidden');
    }, 1500);
  }
});

backBtn.addEventListener('click', () => {
  const wv = getActiveWebview();
  if (wv && wv.canGoBack()) wv.goBack();
});

fwdBtn.addEventListener('click', () => {
  const wv = getActiveWebview();
  if (wv && wv.canGoForward()) wv.goForward();
});

reloadBtn.addEventListener('click', () => {
  const wv = getActiveWebview();
  if (wv) wv.reload();
});

urlBar.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    let url = urlBar.value.trim();
    if (url) {
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        if (!url.includes('.') || url.includes(' ')) {
          url = getSearchUrl(url);
        } else {
          url = 'https://' + url;
        }
      }
      const wv = getActiveWebview();
      if (wv) {
        applyWebviewUserAgent(wv, url);
        if (typeof wv.loadURL === 'function') wv.loadURL(url);
        else wv.src = url;
      }
      suggestionsBox.classList.add('hidden');
    }
  }
});

urlBar.addEventListener('input', (e) => {
  fetchSuggestions(e.target.value);
});

urlBar.addEventListener('blur', () => {
  // Delay to allow clicking suggestions
  setTimeout(() => suggestionsBox.classList.add('hidden'), 200);
});

// Neon Mode Toggle - now with persistence and full sync
neonModeBtn.addEventListener('click', () => {
  neonModeActive = !neonModeActive;
  localStorage.setItem('neonMode', neonModeActive.toString());
  
  if (neonModeActive) {
    document.body.classList.add('neon-mode');
    document.body.style.background = '#000000';
  } else {
    document.body.classList.remove('neon-mode');
    document.body.style.background = '';
  }

  // Sync to ALL webviews that show start.html
  syncNeonToAllWebviews();
});

// Apply settings on changes from other tabs/windows
window.addEventListener('storage', (e) => {
  if (e.key === 'white_settings' || e.key === 'neonMode') {
    applySettings();
  }
});

// Initialize Privacy Settings on boot
const bootSettings = JSON.parse(localStorage.getItem('white_settings') || '{}');
if (window.browserAPI && window.browserAPI.updatePrivacySettings) {
  window.browserAPI.updatePrivacySettings({
    doNotTrack: bootSettings.doNotTrack !== false,
    blockTrackers: bootSettings.blockTrackers !== false
  });
}

// Initialize with saved tabs or one new tab
const savedTabs = JSON.parse(localStorage.getItem('browser_tabs_state') || '[]');

if (savedTabs.length > 0) {
  let tabsCount = 0;
  savedTabs.forEach((data, index) => {
    const url = typeof data === 'string' ? data : data.url;
    const isPinned = typeof data === 'string' ? false : data.pinned;

    if (url && url.startsWith('file://') && url.endsWith('/') && !url.includes('start.html')) return;
    
    const id = createTab(url, true);
    if (isPinned) tabs[id].tab.classList.add('pinned');
    
    tabsCount++;
    if (index === savedTabs.length - 1) activateTab(id);
  });
  if (tabsCount === 0) createTab();
} else {
  createTab();
}

// --- Password Manager Support ---
const VAULT_KEY = (() => {
  let key = localStorage.getItem('white_vault_key');
  if (!key) {
    key = Math.random().toString(36).substring(2) + Date.now().toString(36);
    localStorage.setItem('white_vault_key', key);
  }
  return key;
})();

function xorCrypt(text, key) {
  if (!text) return '';
  let res = '';
  for (let i = 0; i < text.length; i++) {
    res += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return res;
}

function encryptPass(p) { 
  const crypted = xorCrypt(p, VAULT_KEY);
  return Array.from(crypted).map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
}
function decryptPass(hex) { 
  try { 
    const str = hex.match(/.{1,2}/g).map(byte => String.fromCharCode(parseInt(byte, 16))).join('');
    return xorCrypt(str, VAULT_KEY); 
  } catch(e) { return hex; } 
}

let pendingCreds = null;
const passwordModal = document.getElementById('password-modal');
const noOptionsMenu = document.getElementById('no-options-menu');

function handlePasswordSubmission(data) {
  const domain = data.domain;
  const neverSave = JSON.parse(localStorage.getItem('pass_never_save') || '[]');
  if (neverSave.includes(domain)) return;

  const snoozed = JSON.parse(localStorage.getItem('pass_snooze') || '{}');
  if (snoozed[domain] && snoozed[domain] > Date.now()) return;

  // Wait for navigation to confirm login success
  pendingCreds = data;
}

// Global navigation listener to show password modal if creds are pending
window.addEventListener('load', () => {
  // This is for the main window, but we want to detect webview navigation
});

const navigateDebounce = {};

function onWebviewNavigate(tabId) {
  clearTimeout(navigateDebounce[tabId]);
  navigateDebounce[tabId] = setTimeout(() => {
    const tab = tabs[tabId];
    if (!tab) return;
    if (activeTabId === tabId) {
      try {
        const url = tab.webview.getURL();
        updateUrlBar(url);
        applyWebviewUserAgent(tab.webview, url);
      } catch (e) { /* webview not ready */ }
    }
    if (pendingCreds) {
      setTimeout(() => {
        document.getElementById('modal-user').innerText = pendingCreds.username || 'Unknown User';
        passwordModal.classList.remove('hidden');
      }, 1000);
    }
  }, 80);
}

function handleAutoFillRequest(webview, domain) {
  const saved = JSON.parse(localStorage.getItem('white_passwords') || '{}');
  if (saved[domain]) {
    const creds = { ...saved[domain] };
    if (creds.password) creds.password = decryptPass(creds.password);
    webview.send('fill-password', creds);
  }
}

document.getElementById('password-save-btn').onclick = () => {
  if (!pendingCreds) return;
  const saved = JSON.parse(localStorage.getItem('white_passwords') || '{}');
  
  const toSave = { ...pendingCreds };
  if (toSave.password) toSave.password = encryptPass(toSave.password);
  
  saved[pendingCreds.domain] = toSave;
  localStorage.setItem('white_passwords', JSON.stringify(saved));
  passwordModal.classList.add('hidden');
  pendingCreds = null;
};

document.getElementById('password-no-btn').onclick = () => {
  passwordModal.classList.add('hidden');
  pendingCreds = null;
};

document.getElementById('password-snooze-btn').onclick = (e) => {
  e.stopPropagation();
  noOptionsMenu.classList.toggle('hidden');
};

noOptionsMenu.querySelectorAll('button').forEach(btn => {
  btn.onclick = () => {
    const action = btn.dataset.action;
    const domain = pendingCreds.domain;
    
    if (action === '15m') {
      const snoozed = JSON.parse(localStorage.getItem('pass_snooze') || '{}');
      snoozed[domain] = Date.now() + 15 * 60 * 1000;
      localStorage.setItem('pass_snooze', JSON.stringify(snoozed));
    } else if (action === 'custom') {
      const mins = prompt('How many minutes to snooze?', '60');
      if (mins) {
        const snoozed = JSON.parse(localStorage.getItem('pass_snooze') || '{}');
        snoozed[domain] = Date.now() + parseInt(mins) * 60 * 1000;
        localStorage.setItem('pass_snooze', JSON.stringify(snoozed));
      }
    } else if (action === 'never') {
      const neverSave = JSON.parse(localStorage.getItem('pass_never_save') || '[]');
      if (!neverSave.includes(domain)) neverSave.push(domain);
      localStorage.setItem('pass_never_save', JSON.stringify(neverSave));
    }
    
    passwordModal.classList.add('hidden');
    noOptionsMenu.classList.add('hidden');
    pendingCreds = null;
  };
});

window.addEventListener('click', () => {
  noOptionsMenu.classList.add('hidden');
});

// Handle loading URLs from main process (Jump List, etc.)
window.browserAPI.onLoadUrl((url) => {
  createTab(url);
});
window.browserAPI.onReloadActiveTab(() => {
  const wv = getActiveWebview();
  if (wv) wv.reload();
});

// Global key listeners for the main window (toolbar etc)
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey && e.key === 'r') || e.key === 'F5') {
    const tab = tabs[activeTabId];
    if (tab) tab.webview.reload();
  }
  if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
    adjustZoom(0.1);
  }
  if (e.ctrlKey && e.key === '-') {
    adjustZoom(-0.1);
  }
  if (e.ctrlKey && e.key === '0') {
    resetZoom();
  }
});

window.addEventListener('mouseup', (e) => {
  const tab = tabs[activeTabId];
  if (!tab) return;
  if (e.button === 3 && tab.webview.canGoBack()) tab.webview.goBack();
  if (e.button === 4 && tab.webview.canGoForward()) tab.webview.goForward();
});
