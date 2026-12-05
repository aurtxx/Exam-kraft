const ext = typeof browser !== 'undefined' ? browser : chrome;

function setNativeInputValue(input, value) {
  const descriptor = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  if (descriptor && descriptor.set) {
    descriptor.set.call(input, value);
  } else {
    input.value = value;
  }
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function performAutoLogin(force = false) {
  if (!window.location.pathname.startsWith('/login')) return;

  const hasErrorBanner = Boolean(document.querySelector('[role="alert"]'));
  if (!force && hasErrorBanner) {
    return;
  }

  const res = await ext.storage.local.get(['profiles', 'activeProfileId', 'autoLoginEnabled']);
  if (!force && !res.autoLoginEnabled) return;

  const profiles = Array.isArray(res.profiles) ? res.profiles : [];
  const profile =
    profiles.find((p) => p.id === res.activeProfileId) ||
    profiles[0];

  if (!profile || !profile.username || !profile.password) return;

  const userInput =
    document.getElementById('login-username') ||
    document.querySelector('input[name="username"], input[type="text"]');
  const passInput =
    document.getElementById('login-password') ||
    document.querySelector('input[name="password"], input[type="password"]');
  const submitBtn = document.querySelector('form button[type="submit"]');

  if (!userInput || !passInput || !submitBtn) return;

  setNativeInputValue(userInput, profile.username);
  setNativeInputValue(passInput, profile.password);

  setTimeout(() => {
    submitBtn.click();
  }, 50);
}

ext.runtime.onMessage.addListener((msg) => {
  if (msg?.type === 'RUN_AUTO_LOGIN') {
    performAutoLogin(true);
  }
});

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  performAutoLogin(false);
} else {
  window.addEventListener('DOMContentLoaded', () => performAutoLogin(false));
}
