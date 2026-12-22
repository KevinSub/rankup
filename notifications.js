// Notification & Web Push manager for RANKUP
(function (global) {
  // Optional: paste your VAPID public key here for background Web Push (via Supabase Edge Function)
  const VAPID_PUBLIC_KEY = 'YOUR_VAPID_PUBLIC_KEY';
  const NOTIFIED_KEY = 'rankup_notified_v1';

  function isIOS() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  }

  function isStandalone() {
    return Boolean(
      window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
    );
  }

  function isVapidConfigured() {
    return Boolean(VAPID_PUBLIC_KEY && !VAPID_PUBLIC_KEY.includes('YOUR_VAPID_PUBLIC_KEY'));
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i++) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  function getNotifiedMap() {
    try {
      return JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
    } catch {
      return {};
    }
  }

  function markNotified(kind, dateKey) {
    const map = getNotifiedMap();
    map[kind] = dateKey;
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(map));
  }

  async function showLocalNotification(title, body) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    try {
      if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: './icon.svg',
          badge: './icon.svg',
          tag: 'rankup-reminder',
        });
        return true;
      }
      new Notification(title, { body, icon: './icon.svg' });
      return true;
    } catch {
      return false;
    }
  }

  async function syncPushSubscription() {
    const { CLOUD } = global;
    if (!CLOUD || !CLOUD.getSession() || !CLOUD.isConfigured()) return;
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !isVapidConfigured()) return;
    if (Notification.permission !== 'granted') return;

    try {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
        });
      }
      const session = CLOUD.getSession();
      await fetch(`${CLOUD.SUPABASE_URL}/rest/v1/rpc/rankup_save_push_sub`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: CLOUD.getAnonKey ? CLOUD.getAnonKey() : '',
          Authorization: `Bearer ${CLOUD.getAnonKey ? CLOUD.getAnonKey() : ''}`,
        },
        body: JSON.stringify({
          p_username: session.username,
          p_password: session.password,
          p_subscription: sub.toJSON(),
        }),
      });
    } catch (err) {
      console.warn('Could not sync push subscription', err);
    }
  }

  async function enableNotifications() {
    if (isIOS() && !isStandalone()) {
      return {
        ok: false,
        reason: 'On iPhone, add RANKUP to your Home Screen first (Share -> Add to Home Screen), then open it from the Home Screen icon.',
      };
    }
    if (!('Notification' in window)) {
      return { ok: false, reason: 'Notifications are not supported in this browser.' };
    }

    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm !== 'granted') {
      return { ok: false, reason: 'Notification permission was denied in browser settings.' };
    }

    await syncPushSubscription();
    return { ok: true, pushReady: isVapidConfigured() };
  }

  async function sendTestNotification() {
    const res = await enableNotifications();
    if (!res.ok) return res;
    const shown = await showLocalNotification(
      'RANKUP Reminders Active',
      'You will get a morning kickoff and an evening check-in when enabled.'
    );
    return { ok: shown, reason: shown ? '' : 'Could not display notification.' };
  }

  function parseTimeMinutes(hhmm) {
    const [h, m] = String(hhmm || '08:30').split(':').map(Number);
    return (Number.isFinite(h) ? h : 8) * 60 + (Number.isFinite(m) ? m : 30);
  }

  function checkLocalReminders(state) {
    if (!state || !state.settings) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;

    const { STORE } = global;
    const todayKey = STORE.getTodayKey(state);
    const scheduled = STORE.getRoutinesForDate(state, todayKey);
    if (scheduled.length === 0) return;

    const doneMap = state.completions[todayKey] || {};
    const remaining = scheduled.filter((r) => doneMap[r.id] === undefined).length;
    if (remaining === 0) return;

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const notified = getNotifiedMap();

    if (state.settings.notifyStartEnabled && notified.start !== todayKey) {
      const startMin = parseTimeMinutes(state.settings.notifyStartTime || '08:30');
      if (nowMin >= startMin && nowMin <= startMin + 90) {
        markNotified('start', todayKey);
        showLocalNotification(
          'Start Your Day — RANKUP',
          `You have ${scheduled.length} mission${scheduled.length === 1 ? '' : 's'} queued today. Knock out an easy win first!`
        );
      }
    }

    if (state.settings.notifyEndEnabled && notified.end !== todayKey) {
      const endMin = parseTimeMinutes(state.settings.notifyEndTime || '21:00');
      if (nowMin >= endMin) {
        markNotified('end', todayKey);
        showLocalNotification(
          'End-of-Day Check-In — RANKUP',
          `${remaining} task${remaining === 1 ? '' : 's'} still open today. Check off what you completed before reset!`
        );
      }
    }
  }

  function getStatusText() {
    if (isIOS() && !isStandalone()) {
      return 'iPhone: Add to Home Screen first to enable notifications';
    }
    if (!('Notification' in window)) {
      return 'Notifications not supported in this browser';
    }
    if (Notification.permission === 'denied') {
      return 'Notifications blocked in browser/device settings';
    }
    if (Notification.permission === 'granted') {
      return isVapidConfigured()
        ? 'Notifications enabled (background push ready)'
        : 'Notifications enabled (fires while app is open; add VAPID key for background push)';
    }
    return 'Enable a reminder to grant notification permission';
  }

  global.NOTIFY = {
    enableNotifications,
    sendTestNotification,
    syncPushSubscription,
    checkLocalReminders,
    getStatusText,
    isVapidConfigured,
  };
})(window);
