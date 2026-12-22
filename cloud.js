// Supabase RPC Username/Password Auth + Auto-Sync Cloud Save Module
(function (global) {
  const SUPABASE_URL = 'https://jugxihfcxdeliwoikfrz.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp1Z3hpaGZjeGRlbGl3b2lrZnJ6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc5NTU4NzksImV4cCI6MjExMzUzMTg3OX0.tetUn4cKg26eHe0NzsHu_lLVruPQS-1jOZYBpRE2gkE';

  const AUTH_STORAGE_KEY = 'rankup_auth_v1';
  const SYNC_META_KEY = 'rankup_sync_meta_v1';

  let syncTimer = null;
  let pendingState = null;
  let syncStatus = 'idle'; // 'idle' | 'syncing' | 'synced' | 'offline' | 'error'
  let syncError = '';
  let statusListeners = [];

  function isConfigured() {
    return Boolean(SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY'));
  }

  function normalizeUsername(raw) {
    return String(raw || '').trim().toLowerCase();
  }

  function validateUsername(raw) {
    const u = normalizeUsername(raw);
    if (!/^[a-z0-9_$-]{3,24}$/.test(u)) {
      return 'Username must be 3-24 characters (letters, numbers, _, -, or $).';
    }
    return null;
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.username && parsed.password ? parsed : null;
    } catch {
      return null;
    }
  }

  function setSession(session) {
    if (!session) {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return;
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      username: normalizeUsername(session.username),
      password: session.password,
    }));
  }

  function getSyncMeta() {
    try {
      return JSON.parse(localStorage.getItem(SYNC_META_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function setSyncMeta(patch) {
    const cur = getSyncMeta();
    localStorage.setItem(SYNC_META_KEY, JSON.stringify({ ...cur, ...patch }));
  }

  function getUsername() {
    const s = getSession();
    return s ? s.username : null;
  }

  function setStatus(status, errMsg = '') {
    syncStatus = status;
    syncError = errMsg;
    statusListeners.forEach((fn) => {
      try { fn(syncStatus, syncError); } catch { }
    });
  }

  function onStatusChange(fn) {
    statusListeners.push(fn);
  }

  function getStatus() {
    return { status: syncStatus, error: syncError };
  }

  async function callRpc(fnName, body) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { }
    if (!res.ok) {
      const msg = (data && (data.message || data.error_description || data.hint)) || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data;
  }

  async function signUp(rawUsername, password, initialState) {
    if (!isConfigured()) {
      throw new Error('Supabase anon key is not configured yet in cloud.js.');
    }
    const err = validateUsername(rawUsername);
    if (err) throw new Error(err);
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const username = normalizeUsername(rawUsername);

    const data = await callRpc('rankup_signup', {
      p_username: username,
      p_password: password,
      p_save_data: initialState || {},
    });

    setSession({ username, password });
    setSyncMeta({ offlineMode: false, dirty: false, lastSyncedAt: data && data.updated_at ? data.updated_at : new Date().toISOString() });
    setStatus('synced', '');
    return data;
  }

  async function signIn(rawUsername, password) {
    if (!isConfigured()) {
      throw new Error('Supabase anon key is not configured yet in cloud.js.');
    }
    const err = validateUsername(rawUsername);
    if (err) throw new Error(err);
    if (!password) throw new Error('Enter your password.');
    const username = normalizeUsername(rawUsername);

    const data = await callRpc('rankup_login', {
      p_username: username,
      p_password: password,
    });

    setSession({ username, password });
    setSyncMeta({ offlineMode: false, dirty: false, lastSyncedAt: data && data.updated_at ? data.updated_at : null });
    setStatus('synced', '');
    return data;
  }

  async function signOut() {
    clearTimeout(syncTimer);
    pendingState = null;
    setSession(null);
    setSyncMeta({ lastSyncedAt: null, dirty: false });
    setStatus('idle', '');
  }

  async function changePassword(oldPassword, newPassword) {
    const session = getSession();
    if (!session) throw new Error('Not signed in.');
    if (!oldPassword) throw new Error('Enter your current password.');
    if (!newPassword || newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    await callRpc('rankup_change_password', {
      p_username: session.username,
      p_old_password: oldPassword,
      p_new_password: newPassword,
    });
    setSession({ username: session.username, password: newPassword });
    return true;
  }

  async function fetchSave() {
    const session = getSession();
    if (!session) return null;
    return callRpc('rankup_login', {
      p_username: session.username,
      p_password: session.password,
    });
  }

  async function pushSave(state) {
    const session = getSession();
    if (!session) return false;
    if (!navigator.onLine) {
      setSyncMeta({ dirty: true });
      setStatus('offline', 'Offline — will sync when connected');
      return false;
    }

    setStatus('syncing', '');
    try {
      const updatedAt = await callRpc('rankup_save', {
        p_username: session.username,
        p_password: session.password,
        p_save_data: state,
      });
      setSyncMeta({ lastSyncedAt: updatedAt || new Date().toISOString(), dirty: false });
      setStatus('synced', '');
      return true;
    } catch (e) {
      setSyncMeta({ dirty: true });
      setStatus(navigator.onLine ? 'error' : 'offline', e.message || 'Sync failed');
      return false;
    }
  }

  function scheduleAutoSync(state) {
    if (!getSession() || !isConfigured()) return;
    pendingState = state;
    setSyncMeta({ dirty: true });
    if (!navigator.onLine) {
      setStatus('offline', 'Offline — will sync when connected');
      return;
    }
    setStatus('syncing', '');
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      const toPush = pendingState;
      pendingState = null;
      if (toPush) pushSave(toPush);
    }, 800);
  }

  function flushPending(fallbackState) {
    if (!getSession() || !isConfigured()) return;
    const meta = getSyncMeta();
    const toPush = pendingState || (meta.dirty ? fallbackState : null);
    if (toPush) {
      pendingState = null;
      clearTimeout(syncTimer);
      pushSave(toPush);
    }
  }

  function isOfflineMode() {
    return Boolean(getSyncMeta().offlineMode);
  }

  function setOfflineMode(val) {
    setSyncMeta({ offlineMode: Boolean(val) });
  }

  global.CLOUD = {
    SUPABASE_URL,
    getAnonKey: () => SUPABASE_ANON_KEY,
    isConfigured,
    getSession,
    getUsername,
    getSyncMeta,
    isOfflineMode,
    setOfflineMode,
    signUp,
    signIn,
    signOut,
    changePassword,
    fetchSave,
    pushSave,
    scheduleAutoSync,
    flushPending,
    onStatusChange,
    getStatus,
  };
})(window);
