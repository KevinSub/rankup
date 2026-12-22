// Solo local-first storage, XP settlement, multi-day rollover & streak engine
(function (global) {
  const STORAGE_KEY = 'rankup_solo_v1';

  // Fixed, non-editable XP values locked to difficulty tier
  const DIFFICULTY_XP = {
    easy:   { label: 'Easy',   gainXP: 25,  lossXP: 15 },
    medium: { label: 'Medium', gainXP: 50,  lossXP: 30 },
    hard:   { label: 'Hard',   gainXP: 100, lossXP: 60 },
    boss:   { label: 'Boss',   gainXP: 175, lossXP: 100 },
  };

  function getTierXP(difficulty) {
    return DIFFICULTY_XP[difficulty] || DIFFICULTY_XP.medium;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  // Returns YYYY-MM-DD for the logical "app day" considering cutoff hour and optional simulated offset
  function getLogicalDateKey(cutoffHour = 0, dayOffset = 0, baseDate = new Date()) {
    const d = new Date(baseDate.getTime());
    d.setHours(d.getHours() - cutoffHour);
    d.setDate(d.getDate() + dayOffset);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseDateKey(key) {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }

  function addDays(key, n) {
    const d = parseDateKey(key);
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function diffDays(fromKey, toKey) {
    const a = parseDateKey(fromKey);
    const b = parseDateKey(toKey);
    return Math.round((b - a) / 86400000);
  }

  function getDayOfWeek(key) {
    return parseDateKey(key).getDay(); // 0=Sun..6=Sat
  }

  function formatFriendlyDate(key) {
    const d = parseDateKey(key);
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  }

  function createId() {
    return 'rt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function formatShortDate(key) {
    if (!key) return '';
    const d = parseDateKey(key);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function getCurrentWeekDates(todayKey) {
    // Returns Mon..Sun date keys for the week containing todayKey
    const dow = getDayOfWeek(todayKey); // 0=Sun..6=Sat
    const diffFromMon = dow === 0 ? -6 : 1 - dow;
    const monKey = addDays(todayKey, diffFromMon);
    return Array.from({ length: 7 }, (_, i) => addDays(monKey, i));
  }

  function normalizeRoutine(r, fallbackDate) {
    const difficulty = DIFFICULTY_XP[r.difficulty] ? r.difficulty : 'medium';
    const tier = getTierXP(difficulty);
    const validTypes = ['weekly', 'biweekly', 'monthly', 'quarterly', 'interval', 'once'];
    const scheduleType = validTypes.includes(r.scheduleType) ? r.scheduleType : 'weekly';
    const anchorDate = r.anchorDate || r.createdDate || fallbackDate;
    const intervalDays = Math.max(2, Math.min(365, Math.floor(Number(r.intervalDays) || 3)));
    const days = Array.isArray(r.days) && r.days.length > 0 ? r.days : [0, 1, 2, 3, 4, 5, 6];
    return {
      ...r,
      difficulty,
      gainXP: tier.gainXP,
      lossXP: tier.lossXP,
      scheduleType,
      anchorDate,
      intervalDays,
      days,
      createdDate: r.createdDate || fallbackDate,
    };
  }

  function starterRoutines(todayKey) {
    return [
      {
        id: createId(),
        title: 'Make your bed',
        category: 'Chores',
        slot: 'Morning',
        scheduleType: 'weekly',
        days: [0, 1, 2, 3, 4, 5, 6],
        anchorDate: todayKey,
        intervalDays: 14,
        difficulty: 'easy',
        gainXP: DIFFICULTY_XP.easy.gainXP,
        lossXP: DIFFICULTY_XP.easy.lossXP,
        note: 'First small win of the day',
        createdDate: todayKey,
      },
      {
        id: createId(),
        title: 'Drink 2L of water',
        category: 'Self-Care',
        slot: 'Anytime',
        scheduleType: 'weekly',
        days: [0, 1, 2, 3, 4, 5, 6],
        anchorDate: todayKey,
        intervalDays: 14,
        difficulty: 'easy',
        gainXP: DIFFICULTY_XP.easy.gainXP,
        lossXP: DIFFICULTY_XP.easy.lossXP,
        note: 'Keep a bottle within reach',
        createdDate: todayKey,
      },
      {
        id: createId(),
        title: 'Brush, floss & wash face',
        category: 'Self-Care',
        slot: 'Evening',
        scheduleType: 'weekly',
        days: [0, 1, 2, 3, 4, 5, 6],
        anchorDate: todayKey,
        intervalDays: 14,
        difficulty: 'medium',
        gainXP: DIFFICULTY_XP.medium.gainXP,
        lossXP: DIFFICULTY_XP.medium.lossXP,
        note: 'Reset before sleep',
        createdDate: todayKey,
      },
      {
        id: createId(),
        title: '20 min workout or brisk walk',
        category: 'Health',
        slot: 'Afternoon',
        scheduleType: 'weekly',
        days: [1, 3, 5],
        anchorDate: todayKey,
        intervalDays: 14,
        difficulty: 'hard',
        gainXP: DIFFICULTY_XP.hard.gainXP,
        lossXP: DIFFICULTY_XP.hard.lossXP,
        note: 'Shoes on is the hardest step',
        createdDate: todayKey,
      },
      {
        id: createId(),
        title: 'Tidy desk & kitchen sink',
        category: 'Chores',
        slot: 'Evening',
        scheduleType: 'weekly',
        days: [0, 1, 2, 3, 4, 5, 6],
        anchorDate: todayKey,
        intervalDays: 14,
        difficulty: 'medium',
        gainXP: DIFFICULTY_XP.medium.gainXP,
        lossXP: DIFFICULTY_XP.medium.lossXP,
        note: '10-minute reset beats a mess',
        createdDate: todayKey,
      },
      {
        id: createId(),
        title: 'Deep focus block (no phone)',
        category: 'Focus',
        slot: 'Morning',
        scheduleType: 'weekly',
        days: [1, 2, 3, 4, 5],
        anchorDate: todayKey,
        intervalDays: 14,
        difficulty: 'hard',
        gainXP: DIFFICULTY_XP.hard.gainXP,
        lossXP: DIFFICULTY_XP.hard.lossXP,
        note: '25 minutes on your #1 priority',
        createdDate: todayKey,
      },
      {
        id: createId(),
        title: 'Change bedsheets',
        category: 'Chores',
        slot: 'Anytime',
        scheduleType: 'biweekly',
        days: [],
        anchorDate: todayKey,
        intervalDays: 14,
        difficulty: 'boss',
        gainXP: DIFFICULTY_XP.boss.gainXP,
        lossXP: DIFFICULTY_XP.boss.lossXP,
        note: 'Fresh sheets every 2 weeks',
        createdDate: todayKey,
      },
    ];
  }

  function createFreshState(keepRoutines = null) {
    const todayKey = getLogicalDateKey(0, 0);
    return {
      version: 1,
      xp: 0,
      lifetimeXP: 0,
      totalXPLost: 0,
      totalCompleted: 0,
      prestige: 0,
      prestigeHistory: [], // { level, date }
      streak: 0,
      bestStreak: 0,
      lastProcessedDate: todayKey,
      dayOffset: 0, // used only by test/simulate next day button
      routines: keepRoutines || starterRoutines(todayKey),
      // completions[YYYY-MM-DD] = { [routineId]: awardedXP }
      completions: {},
      // daySummaries[YYYY-MM-DD] = { completed, missed, earned, lost, settled }
      daySummaries: {},
      // logs: [{ type: 'gain'|'miss'|'rankup'|'derank'|'prestige', title, xp, date }]
      logs: [],
      settings: {
        sound: true,
        vacation: false,
        cutoffHour: 0,
        penaltyMult: 1,
        notifyStartEnabled: false,
        notifyStartTime: '08:30',
        notifyEndEnabled: false,
        notifyEndTime: '21:00',
        timezone: (Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC',
      },
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createFreshState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return createFreshState();
      const fresh = createFreshState([]);
      const todayKey = getLogicalDateKey(
        (parsed.settings && parsed.settings.cutoffHour) || 0,
        parsed.dayOffset || 0
      );
      const routines = Array.isArray(parsed.routines)
        ? parsed.routines.map((r) => normalizeRoutine(r, todayKey))
        : fresh.routines;
      return {
        ...fresh,
        ...parsed,
        settings: { ...fresh.settings, ...(parsed.settings || {}) },
        routines,
        completions: parsed.completions || {},
        daySummaries: parsed.daySummaries || {},
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
        prestigeHistory: Array.isArray(parsed.prestigeHistory) ? parsed.prestigeHistory : [],
      };
    } catch {
      return createFreshState();
    }
  }

  let onSaveHook = null;

  function setOnSave(fn) {
    onSaveHook = typeof fn === 'function' ? fn : null;
  }

  function saveState(state, opts = {}) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (!opts.skipSync && onSaveHook) {
        onSaveHook(state);
      }
    } catch (e) {
      console.warn('Could not save state', e);
    }
  }

  function getTodayKey(state) {
    return getLogicalDateKey(state.settings.cutoffHour || 0, state.dayOffset || 0);
  }

  // Checks if a routine falls on dateKey according to its repeat rule (ignoring createdDate)
  function isRoutineScheduledOnDate(r, dateKey) {
    const type = r.scheduleType || 'weekly';
    const anchor = r.anchorDate || r.createdDate || dateKey;

    if (dateKey < anchor) return false;

    if (type === 'weekly') {
      const dow = getDayOfWeek(dateKey);
      return Array.isArray(r.days) && r.days.includes(dow);
    }

    if (type === 'once') {
      return dateKey === anchor;
    }

    if (type === 'biweekly') {
      return diffDays(anchor, dateKey) % 14 === 0;
    }

    if (type === 'interval') {
      const step = Math.max(2, Math.floor(Number(r.intervalDays) || 3));
      return diffDays(anchor, dateKey) % step === 0;
    }

    if (type === 'monthly' || type === 'quarterly') {
      const [ay, am, ad] = anchor.split('-').map(Number);
      const [ty, tm, td] = dateKey.split('-').map(Number);
      const monthDiff = (ty - ay) * 12 + (tm - am);
      if (monthDiff < 0) return false;
      const monthStep = type === 'quarterly' ? 3 : 1;
      if (monthDiff % monthStep !== 0) return false;
      const lastDay = new Date(ty, tm, 0).getDate(); // day 0 of next month = last day of tm
      const dueDay = Math.min(ad, lastDay);
      return td === dueDay;
    }

    return false;
  }

  // Used for Today / settlement so users are never penalized for days before a routine existed
  function getRoutinesForDate(state, dateKey) {
    return state.routines.filter((r) => {
      if (r.createdDate && dateKey < r.createdDate) return false;
      return isRoutineScheduledOnDate(r, dateKey);
    });
  }

  // Returns up to `count` upcoming due date keys starting from `fromKey` (inclusive)
  function getNextOccurrences(r, fromKey, count = 3) {
    const out = [];
    const type = r.scheduleType || 'weekly';
    const anchor = r.anchorDate || fromKey;
    const scanStart = anchor > fromKey ? anchor : fromKey;
    if (type === 'once') {
      return anchor >= fromKey ? [anchor] : [];
    }
    const maxScan = type === 'quarterly' ? 400 : 120;
    for (let i = 0; i < maxScan && out.length < count; i++) {
      const k = addDays(scanStart, i);
      if (isRoutineScheduledOnDate(r, k)) out.push(k);
    }
    return out;
  }

  function describeSchedule(r, todayKey) {
    const type = r.scheduleType || 'weekly';
    const anchor = r.anchorDate || todayKey;
    if (type === 'biweekly') return `Every 2 weeks · from ${formatShortDate(anchor)}`;
    if (type === 'monthly') {
      const day = Number(anchor.split('-')[2]);
      return `Monthly · day ${day}${day >= 29 ? ' (or last day)' : ''}`;
    }
    if (type === 'quarterly') {
      return `Quarterly · from ${formatShortDate(anchor)}`;
    }
    if (type === 'interval') {
      const step = Math.max(2, Math.floor(Number(r.intervalDays) || 3));
      return `Every ${step} days · from ${formatShortDate(anchor)}`;
    }
    if (type === 'once') {
      return `One-time · ${formatShortDate(anchor)}`;
    }
    if (r.anchorDate && r.anchorDate > todayKey) {
      return `Weekly · from ${formatShortDate(r.anchorDate)}`;
    }
    return 'Weekly';
  }

  function getEffectiveGain(state, routine) {
    const base = getTierXP(routine.difficulty).gainXP;
    const bonusPct = global.RANK_SYSTEM.getPrestigeBonusPct(state.prestige || 0);
    return Math.round(base * (1 + bonusPct / 100));
  }

  function getEffectiveLoss(state, routine) {
    const base = getTierXP(routine.difficulty).lossXP;
    const mult = Number(state.settings.penaltyMult);
    const safeMult = Number.isFinite(mult) ? mult : 1;
    return Math.round(base * safeMult);
  }

  function pushLog(state, entry) {
    state.logs.unshift({
      ...entry,
      ts: Date.now(),
    });
    if (state.logs.length > 120) state.logs.length = 120;
  }

  // Settles all elapsed days strictly before todayKey.
  // Returns null if nothing to settle, or a debrief object summarizing missed tasks & XP changes.
  function settleElapsedDays(state) {
    const todayKey = getTodayKey(state);
    if (!state.lastProcessedDate) {
      state.lastProcessedDate = todayKey;
      return null;
    }
    const elapsed = diffDays(state.lastProcessedDate, todayKey);
    if (elapsed <= 0) return null;

    // Guard against huge clock jumps (cap backfill to 30 days)
    const daysToProcess = Math.min(elapsed, 30);
    const startKey = elapsed > 30 ? addDays(todayKey, -30) : state.lastProcessedDate;

    const oldRank = global.RANK_SYSTEM.getRankForXP(state.xp).rank;
    const missedItems = [];
    let totalEarned = 0;
    let totalLost = 0;
    let totalDoneCount = 0;

    for (let i = 0; i < daysToProcess; i++) {
      const dayKey = addDays(startKey, i);
      const scheduled = getRoutinesForDate(state, dayKey);
      const dayDone = state.completions[dayKey] || {};
      let dayEarned = 0;
      let dayLost = 0;
      let dayMissed = 0;
      let dayCompleted = 0;

      for (const r of scheduled) {
        if (dayDone[r.id] !== undefined) {
          dayCompleted++;
          dayEarned += Number(dayDone[r.id]) || 0;
        } else {
          dayMissed++;
          if (!state.settings.vacation) {
            const penalty = getEffectiveLoss(state, r);
            if (penalty > 0) {
              dayLost += penalty;
              missedItems.push({ title: r.title, loss: penalty, date: dayKey });
              pushLog(state, {
                type: 'miss',
                title: `Missed: ${r.title}`,
                xp: -penalty,
                date: dayKey,
              });
            }
          }
        }
      }

      // Apply daily XP penalty
      if (dayLost > 0) {
        state.xp = Math.max(0, state.xp - dayLost);
        state.totalXPLost += dayLost;
      }

      // Update streak: if scheduled tasks exist and all completed -> increment streak;
      // if paused (vacation) or no tasks scheduled -> keep streak; else reset to 0.
      if (scheduled.length > 0 && !state.settings.vacation) {
        if (dayMissed === 0 && dayCompleted > 0) {
          state.streak += 1;
          if (state.streak > state.bestStreak) state.bestStreak = state.streak;
        } else if (dayMissed > 0) {
          state.streak = 0;
        }
      }

      state.daySummaries[dayKey] = {
        completed: dayCompleted,
        missed: dayMissed,
        earned: dayEarned,
        lost: dayLost,
        settled: true,
        vacation: !!state.settings.vacation,
      };

      totalEarned += dayEarned;
      totalLost += dayLost;
      totalDoneCount += dayCompleted;
    }

    state.lastProcessedDate = todayKey;

    const newRank = global.RANK_SYSTEM.getRankForXP(state.xp).rank;
    const deranked = newRank.id < oldRank.id;
    if (deranked) {
      pushLog(state, {
        type: 'derank',
        title: `Deranked to ${newRank.name}`,
        xp: 0,
        date: todayKey,
      });
    }

    saveState(state);

    if (missedItems.length === 0 && totalDoneCount === 0) return null;

    return {
      daysSettled: daysToProcess,
      completed: totalDoneCount,
      missed: missedItems,
      earned: totalEarned,
      lost: totalLost,
      oldRank,
      newRank,
      deranked,
      vacation: !!state.settings.vacation,
    };
  }

  function exportJSON(state) {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.routines)) {
      throw new Error('Invalid backup file format.');
    }
    const fresh = createFreshState([]);
    const fallbackDate = getLogicalDateKey(
      (parsed.settings && parsed.settings.cutoffHour) || 0,
      parsed.dayOffset || 0
    );
    return {
      ...fresh,
      ...parsed,
      settings: { ...fresh.settings, ...(parsed.settings || {}) },
      routines: parsed.routines.map((r) => normalizeRoutine(r, fallbackDate)),
      completions: parsed.completions || {},
      daySummaries: parsed.daySummaries || {},
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      prestigeHistory: Array.isArray(parsed.prestigeHistory) ? parsed.prestigeHistory : [],
    };
  }

  global.STORE = {
    STORAGE_KEY,
    DIFFICULTY_XP,
    getTierXP,
    normalizeRoutine,
    createId,
    getTodayKey,
    addDays,
    getDayOfWeek,
    getCurrentWeekDates,
    formatFriendlyDate,
    formatShortDate,
    loadState,
    saveState,
    setOnSave,
    createFreshState,
    isRoutineScheduledOnDate,
    getRoutinesForDate,
    getNextOccurrences,
    describeSchedule,
    getEffectiveGain,
    getEffectiveLoss,
    pushLog,
    settleElapsedDays,
    exportJSON,
    importJSON,
  };
})(window);
