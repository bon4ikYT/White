const { ipcRenderer, contextBridge } = require('electron');

// Expose reportBug to the error page and other webview content
if (contextBridge) {
  contextBridge.exposeInMainWorld('browserAPI', {
    reportBug: (data) => ipcRenderer.sendToHost('report-bug', data)
  });
} else {
  window.browserAPI = {
    reportBug: (data) => ipcRenderer.sendToHost('report-bug', data)
  };
}

// --- Zoom Logic ---
window.addEventListener('wheel', (e) => {
  if (e.ctrlKey) {
    const direction = e.deltaY > 0 ? 'out' : 'in';
    ipcRenderer.sendToHost('zoom', direction);
  }
}, { passive: true });

// --- Password Manager Logic ---
window.addEventListener('submit', (e) => {
  const form = e.target;
  
  // Robust field detection
  const allInputs = Array.from(form.querySelectorAll('input'));
  const passwordField = allInputs.find(i => i.type === 'password' || i.name?.toLowerCase().includes('pass') || i.id?.toLowerCase().includes('pass'));
  
  if (passwordField) {
    // Find username/nick/email
    const userField = allInputs.find(i => 
      (i.type === 'email' || i.type === 'text') && 
      (i.name?.toLowerCase().match(/user|nick|login|email|mail/) || 
       i.id?.toLowerCase().match(/user|nick|login|email|mail/) ||
       i.placeholder?.toLowerCase().match(/user|nick|login|email|mail/))
    );
    
    if (passwordField.value) {
      ipcRenderer.sendToHost('password-submitted', {
        username: userField ? userField.value : '',
        password: passwordField.value,
        domain: window.location.hostname
      });
    }
  }
}, true);

// Listen for auto-fill request
ipcRenderer.on('fill-password', (event, data) => {
  const allInputs = Array.from(document.querySelectorAll('input'));
  
  // Fill passwords
  const passwordFields = allInputs.filter(i => i.type === 'password' || i.name?.toLowerCase().includes('pass') || i.id?.toLowerCase().includes('pass'));
  passwordFields.forEach(pf => {
    pf.value = data.password;
    pf.dispatchEvent(new Event('input', { bubbles: true }));
    pf.dispatchEvent(new Event('change', { bubbles: true }));
  });
  
  // Fill user/nick/email
  const userFields = allInputs.filter(i => 
    (i.type === 'email' || i.type === 'text') && 
    (i.name?.toLowerCase().match(/user|nick|login|email|mail/) || 
     i.id?.toLowerCase().match(/user|nick|login|email|mail/))
  );
  
  userFields.forEach(uf => {
    if (!uf.value || uf.value === data.username) {
      uf.value = data.username;
      uf.dispatchEvent(new Event('input', { bubbles: true }));
      uf.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
});

window.addEventListener('DOMContentLoaded', () => {
  ipcRenderer.sendToHost('page-ready-for-autofill', { domain: window.location.hostname });
});
