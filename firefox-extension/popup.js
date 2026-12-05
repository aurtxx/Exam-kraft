const ext = typeof browser !== 'undefined' ? browser : chrome;

const DEFAULT_PROFILES = [
  { id: 'superadmin', label: 'Super Admin', username: 'superadmin@exam-kraft.local', password: 'Admin@123456' },
  { id: 'orgadmin', label: 'Org Admin', username: 'orgadmin@exam-kraft.local', password: 'OrgAdmin@123456' },
  { id: 'teacher', label: 'Faculty / Teacher', username: 'faculty@exam-kraft.local', password: 'Faculty@123456' },
  { id: 'student', label: 'Student Candidate', username: 'candidate101@exam-kraft.local', password: 'Student@123456' },
];

async function getState() {
  const res = await ext.storage.local.get(['profiles', 'activeProfileId', 'autoLoginEnabled']);
  const profiles = Array.isArray(res.profiles) && res.profiles.length > 0 ? res.profiles : DEFAULT_PROFILES;
  const activeProfileId = res.activeProfileId || profiles[0].id;
  const autoLoginEnabled = Boolean(res.autoLoginEnabled);
  return { profiles, activeProfileId, autoLoginEnabled };
}

function setStatus(msg) {
  const el = document.getElementById('status-msg');
  if (el) el.textContent = msg;
}

async function render() {
  const { profiles, activeProfileId, autoLoginEnabled } = await getState();
  const checkbox = document.getElementById('auto-enabled');
  checkbox.checked = autoLoginEnabled;

  const list = document.getElementById('profiles-list');
  list.innerHTML = '';

  profiles.forEach((p) => {
    const row = document.createElement('div');
    row.className = `profile-item ${p.id === activeProfileId ? 'active' : ''}`;
    row.addEventListener('click', async () => {
      await ext.storage.local.set({ activeProfileId: p.id });
      setStatus(`Selected ${p.label}`);
      render();
    });

    const meta = document.createElement('div');
    meta.className = 'profile-meta';

    const label = document.createElement('span');
    label.className = 'profile-label';
    label.textContent = p.label;

    const user = document.createElement('span');
    user.className = 'profile-user';
    user.textContent = p.username;

    meta.appendChild(label);
    meta.appendChild(user);
    row.appendChild(meta);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'delete-btn';
    del.textContent = '×';
    del.title = 'Remove profile';
    del.addEventListener('click', async (e) => {
      e.stopPropagation();
      const next = profiles.filter((item) => item.id !== p.id);
      await ext.storage.local.set({
        profiles: next.length ? next : DEFAULT_PROFILES,
        activeProfileId: next.length ? next[0].id : DEFAULT_PROFILES[0].id,
      });
      render();
    });
    row.appendChild(del);

    list.appendChild(row);
  });
}

document.getElementById('auto-enabled').addEventListener('change', async (e) => {
  await ext.storage.local.set({ autoLoginEnabled: e.target.checked });
  setStatus(e.target.checked ? 'Auto-login enabled' : 'Auto-login disabled');
});

document.getElementById('add-profile-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const label = document.getElementById('new-label').value.trim();
  const username = document.getElementById('new-username').value.trim();
  const password = document.getElementById('new-password').value.trim();
  if (!label || !username || !password) return;

  const { profiles } = await getState();
  const newProfile = { id: `custom_${Date.now()}`, label, username, password };
  const next = [...profiles, newProfile];
  await ext.storage.local.set({ profiles: next, activeProfileId: newProfile.id });

  e.target.reset();
  setStatus(`Saved ${label}`);
  render();
});

document.getElementById('login-now-btn').addEventListener('click', async () => {
  const tabs = await ext.tabs.query({ active: true, currentWindow: true });
  if (!tabs[0]?.id) return;
  try {
    await ext.tabs.sendMessage(tabs[0].id, { type: 'RUN_AUTO_LOGIN' });
    setStatus('Triggered auto-login on active tab');
  } catch {
    setStatus('Open an Exam-Kraft /login page first');
  }
});

render();
