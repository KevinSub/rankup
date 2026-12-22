// RANKUP — Solo Mobile Web App Controller
(function () {
  const { RANK_SYSTEM, STORE, SFX, CLOUD, NOTIFY } = window;

  let state = STORE.loadState();
  SFX.setEnabled(state.settings.sound !== false);

  let activeTab = 'today';
  let todayFilter = 'all';
  let routineDayFilter = 'all';
  let toastTimer = null;
  let editingRoutineId = null;

  const SLOT_ORDER = ['Morning', 'Afternoon', 'Evening', 'Anytime'];
  const DAY_LETTERS_MON = [
    { d: 1, lbl: 'M' },
    { d: 2, lbl: 'T' },
    { d: 3, lbl: 'W' },
    { d: 4, lbl: 'T' },
    { d: 5, lbl: 'F' },
    { d: 6, lbl: 'S' },
    { d: 0, lbl: 'S' },
  ];

  // Shortcuts
  const $ = (id) => document.getElementById(id);

  function escapeHTML(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyRankTheme(tier) {
    const root = document.documentElement.style;
    root.setProperty('--rank-accent', tier.accent);
    root.setProperty('--rank-accent-2', tier.accent2);
    root.setProperty('--rank-glow', tier.glow);
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function spawnXPFloater(text, clientX, clientY, isGain = true) {
    const el = document.createElement('div');
    el.className = `xp-floater ${isGain ? 'gain' : 'loss'}`;
    el.textContent = text;
    el.style.left = `${clientX}px`;
    el.style.top = `${clientY}px`;
    $('xp-floater-layer').appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  // Confetti burst for Rank Up / Prestige / Full Clear
  function launchConfetti(colors = ['#38d39f', '#f6c453', '#38bdf8', '#f0abfc']) {
    const canvas = $('fx-canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const particles = Array.from({ length: 68 }, () => ({
      x: w * 0.5 + (Math.random() - 0.5) * 60,
      y: h * 0.36 + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 10,
      vy: -Math.random() * 9 - 3,
      size: Math.random() * 6 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.25,
      alpha: 1,
    }));

    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, w, h);
      frames++;
      let alive = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.vx *= 0.99;
        p.rot += p.vr;
        if (frames > 40) p.alpha -= 0.025;
        if (p.alpha <= 0) continue;
        alive++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
      if (alive > 0 && frames < 120) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    }
    requestAnimationFrame(tick);
  }

  function vibrate(ms) {
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch { }
    }
  }

  // Countdown until logical day rollover
  function updateResetTimer() {
    const cutoff = Number(state.settings.cutoffHour || 0);
    const now = new Date();
    const next = new Date(now.getTime());
    next.setHours(cutoff, 0, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
    const diffMs = next - now;
    const hrs = Math.floor(diffMs / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);
    const el = $('hero-reset-timer');
    if (el) {
      el.textContent = state.settings.vacation
        ? 'Penalties paused'
        : `Resets in ${hrs}h ${String(mins).padStart(2, '0')}m`;
    }
  }

  // Compute active display streak (if all of today's tasks are done, reflect +1 preview)
  function getDisplayStreak(todayKey) {
    const scheduled = STORE.getRoutinesForDate(state, todayKey);
    const doneMap = state.completions[todayKey] || {};
    const allDone = scheduled.length > 0 && scheduled.every((r) => doneMap[r.id] !== undefined);
    return allDone ? state.streak + 1 : state.streak;
  }

  // ===== RENDER: TOPBAR =====
  function renderTopbar() {
    const todayKey = STORE.getTodayKey(state);
    const simTag = state.dayOffset ? ` (+${state.dayOffset}d)` : '';
    $('topbar-date').textContent = STORE.formatFriendlyDate(todayKey) + simTag;

    const dispStreak = getDisplayStreak(todayKey);
    $('streak-count').textContent = dispStreak;
    $('streak-badge').classList.toggle('cold', dispStreak === 0);
  }

  // ===== RENDER: TODAY TAB =====
  function renderToday() {
    const todayKey = STORE.getTodayKey(state);
    const info = RANK_SYSTEM.getRankForXP(state.xp);
    applyRankTheme(info.tier);

    $('hero-emblem-wrap').innerHTML = RANK_SYSTEM.renderRankSVG(info.rank.id);
    $('hero-tier-label').textContent = info.tier.label;
    $('hero-rank-name').textContent = info.rank.name;
    $('hero-xp-current').textContent = `${state.xp.toLocaleString()} XP`;

    if (info.next) {
      $('hero-xp-next').textContent = `/ ${info.next.xp.toLocaleString()} XP`;
      const rem = info.next.xp - state.xp;
      $('hero-next-label').textContent = `${rem.toLocaleString()} XP to ${info.next.name}`;
    } else {
      $('hero-xp-next').textContent = '· MAX';
      $('hero-next-label').textContent = 'Apex Sovereign achieved — Prestige ready';
    }

    const pct = Math.round(info.progress * 100);
    $('hero-xp-fill').style.width = `${pct}%`;
    $('hero-xp-track').setAttribute('aria-valuenow', String(pct));

    const pChip = $('hero-prestige-chip');
    const bonusTag = $('hero-bonus-tag');
    if (state.prestige > 0) {
      pChip.textContent = `P-${RANK_SYSTEM.toRoman(state.prestige)}`;
      pChip.classList.remove('hidden');
      bonusTag.textContent = `+${RANK_SYSTEM.getPrestigeBonusPct(state.prestige)}% XP`;
      bonusTag.classList.remove('hidden');
    } else {
      pChip.classList.add('hidden');
      bonusTag.classList.add('hidden');
    }

    $('hero-prestige-cta').classList.toggle('hidden', !info.isMax);
    $('vacation-banner').classList.toggle('hidden', !state.settings.vacation);

    // Today's tasks & telemetry
    const scheduled = STORE.getRoutinesForDate(state, todayKey);
    const doneMap = state.completions[todayKey] || {};

    let doneCount = 0;
    let earnedToday = 0;
    let riskToday = 0;
    for (const r of scheduled) {
      if (doneMap[r.id] !== undefined) {
        doneCount++;
        earnedToday += Number(doneMap[r.id]) || 0;
      } else if (!state.settings.vacation) {
        riskToday += STORE.getEffectiveLoss(state, r);
      }
    }

    $('tele-done').textContent = `${doneCount}/${scheduled.length}`;
    $('tele-earned').textContent = `+${earnedToday}`;
    $('tele-risk').textContent = riskToday > 0 ? `-${riskToday}` : '0';

    const listEl = $('today-task-list');
    let filtered = scheduled;
    if (todayFilter === 'open') filtered = scheduled.filter((r) => doneMap[r.id] === undefined);
    if (todayFilter === 'done') filtered = scheduled.filter((r) => doneMap[r.id] !== undefined);

    if (scheduled.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>Recovery Day</h3>
          <p>No routines scheduled for today. Rest up — zero XP is at risk.</p>
          <button class="primary-btn compact" id="empty-add-btn" type="button">+ Add Routine</button>
        </div>
      `;
      const btn = $('empty-add-btn');
      if (btn) btn.addEventListener('click', () => openRoutineModal());
      return;
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>${todayFilter === 'open' ? 'All Clear! 🏆' : 'Nothing Checked Yet'}</h3>
          <p>${todayFilter === 'open' ? 'Every operation for today is complete. Streak protected!' : 'Check off a routine to earn XP and climb the ladder.'}</p>
        </div>
      `;
      return;
    }

    // Group by time window
    let html = '';
    for (const slot of SLOT_ORDER) {
      const group = filtered.filter((r) => (r.slot || 'Anytime') === slot);
      if (!group.length) continue;
      html += `<div class="slot-group"><div class="slot-heading">${slot}</div><div class="task-list">`;
      for (const r of group) {
        const isDone = doneMap[r.id] !== undefined;
        const gain = isDone ? Number(doneMap[r.id]) : STORE.getEffectiveGain(state, r);
        const loss = STORE.getEffectiveLoss(state, r);
        html += `
          <div class="task-card ${isDone ? 'done' : ''}" data-task-id="${escapeHTML(r.id)}" role="button" tabindex="0" aria-pressed="${isDone}">
            <div class="task-check" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
            </div>
            <div class="task-body">
              <div class="task-title">${escapeHTML(r.title)}</div>
              ${r.note ? `<div class="task-note">${escapeHTML(r.note)}</div>` : ''}
              <div class="task-meta">
                <span class="cat-tag">${escapeHTML(r.category)}</span>
                ${r.scheduleType && r.scheduleType !== 'weekly' ? `<span class="cat-tag">${escapeHTML(r.scheduleType === 'biweekly' ? 'Bi-weekly' : r.scheduleType === 'interval' ? `Every ${r.intervalDays}d` : r.scheduleType.charAt(0).toUpperCase() + r.scheduleType.slice(1))}</span>` : ''}
                <span class="diff-dot ${escapeHTML(r.difficulty || 'medium')}">${escapeHTML(r.difficulty || 'medium')}</span>
              </div>
            </div>
            <div class="task-stakes">
              <span class="stake-gain">+${gain} XP</span>
              <span class="stake-loss">${state.settings.vacation ? 'paused' : `-${loss} miss`}</span>
            </div>
          </div>
        `;
      }
      html += `</div></div>`;
    }
    listEl.innerHTML = html;

    listEl.querySelectorAll('.task-card').forEach((card) => {
      const id = card.getAttribute('data-task-id');
      card.addEventListener('click', (e) => toggleTask(id, e));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleTask(id, e);
        }
      });
    });

    updateResetTimer();
  }

  // ===== ACTION: TOGGLE TASK =====
  function toggleTask(routineId, event) {
    const todayKey = STORE.getTodayKey(state);
    const routine = state.routines.find((r) => r.id === routineId);
    if (!routine) return;

    if (!state.completions[todayKey]) state.completions[todayKey] = {};
    const doneMap = state.completions[todayKey];
    const oldRankInfo = RANK_SYSTEM.getRankForXP(state.xp);

    // Position for floating XP badge
    const rect = event && event.currentTarget ? event.currentTarget.getBoundingClientRect() : null;
    const fx = rect ? rect.left + rect.width * 0.75 : window.innerWidth * 0.5;
    const fy = rect ? rect.top + 10 : window.innerHeight * 0.4;

    if (doneMap[routineId] === undefined) {
      const gain = STORE.getEffectiveGain(state, routine);
      doneMap[routineId] = gain;
      state.xp += gain;
      state.lifetimeXP += gain;
      state.totalCompleted += 1;
      STORE.pushLog(state, {
        type: 'gain',
        title: routine.title,
        xp: gain,
        date: todayKey,
      });

      SFX.check();
      vibrate(18);
      spawnXPFloater(`+${gain} XP`, fx, fy, true);

      const newRankInfo = RANK_SYSTEM.getRankForXP(state.xp);
      const scheduled = STORE.getRoutinesForDate(state, todayKey);
      const allCleared = scheduled.length > 0 && scheduled.every((r) => doneMap[r.id] !== undefined);

      if (newRankInfo.rank.id > oldRankInfo.rank.id) {
        STORE.pushLog(state, {
          type: 'rankup',
          title: `Promoted to ${newRankInfo.rank.name}`,
          xp: 0,
          date: todayKey,
        });
        setTimeout(() => showRankChangeModal(newRankInfo.rank, 'up'), 220);
      } else if (allCleared) {
        launchConfetti(['#38d39f', '#7dd3fc', '#fde68a']);
        showToast('All daily operations complete! 🔥');
      }
    } else {
      const prevAwarded = Number(doneMap[routineId]) || 0;
      delete doneMap[routineId];
      state.xp = Math.max(0, state.xp - prevAwarded);
      state.lifetimeXP = Math.max(0, state.lifetimeXP - prevAwarded);
      state.totalCompleted = Math.max(0, state.totalCompleted - 1);
      // Remove matching latest gain log if present
      const idx = state.logs.findIndex((l) => l.type === 'gain' && l.title === routine.title && l.date === todayKey);
      if (idx !== -1) state.logs.splice(idx, 1);

      SFX.uncheck();
      spawnXPFloater(`-${prevAwarded} XP`, fx, fy, false);
    }

    STORE.saveState(state);
    renderAll();
  }

  // ===== RENDER: ROUTINES TAB =====
  function renderRoutines() {
    const todayKey = STORE.getTodayKey(state);
    const todayDow = STORE.getDayOfWeek(todayKey);
    const weekDates = STORE.getCurrentWeekDates(todayKey); // Mon..Sun actual date keys

    // Current-week XP load bars (accurately includes bi-weekly, monthly, quarterly, interval, once)
    const totals = DAY_LETTERS_MON.map(({ d, lbl }, idx) => {
      const dateKey = weekDates[idx];
      const xp = state.routines
        .filter((r) => STORE.isRoutineScheduledOnDate(r, dateKey))
        .reduce((acc, r) => acc + STORE.getEffectiveGain(state, r), 0);
      return { d, lbl, dateKey, xp };
    });
    const maxDayXP = Math.max(1, ...totals.map((t) => t.xp));
    const weekSum = totals.reduce((a, b) => a + b.xp, 0);
    $('weekly-total-xp').textContent = `${weekSum.toLocaleString()} XP / wk`;

    $('weekly-xp-bars').innerHTML = totals
      .map((t) => {
        const h = t.xp > 0 ? Math.max(10, Math.round((t.xp / maxDayXP) * 100)) : 4;
        return `
          <div class="week-bar-col ${t.d === todayDow ? 'today' : ''}" title="${t.lbl} (${STORE.formatShortDate(t.dateKey)}): ${t.xp} XP">
            <div class="week-bar-track">
              <div class="week-bar-fill" style="height:${h}%; opacity:${t.xp > 0 ? 1 : 0.2}"></div>
            </div>
            <span class="week-bar-lbl">${t.lbl}</span>
          </div>
        `;
      })
      .join('');

    const listEl = $('routines-list');
    let items = state.routines;
    if (routineDayFilter !== 'all') {
      const targetDow = Number(routineDayFilter);
      const match = totals.find((t) => t.d === targetDow);
      if (match) {
        items = state.routines.filter((r) => STORE.isRoutineScheduledOnDate(r, match.dateKey));
      }
    }

    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <h3>No routines scheduled</h3>
          <p>Tap "+ New" to add a weekly, bi-weekly, monthly, or custom task.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = items
      .map((r) => {
        const gain = STORE.getEffectiveGain(state, r);
        const loss = STORE.getEffectiveLoss(state, r);
        const isWeekly = (r.scheduleType || 'weekly') === 'weekly';
        let scheduleHTML = '';
        if (isWeekly) {
          const dayChips = DAY_LETTERS_MON
            .map(({ d, lbl }) => `<span class="mini-day ${r.days.includes(d) ? 'on' : ''}">${lbl}</span>`)
            .join('');
          scheduleHTML = `<div class="routine-days-mini">${dayChips}</div>`;
        } else {
          const desc = STORE.describeSchedule(r, todayKey);
          const next = STORE.getNextOccurrences(r, todayKey, 1)[0];
          const nextLbl = !next
            ? 'Ended'
            : next === todayKey
              ? 'Due today'
              : `Next: ${STORE.formatShortDate(next)}`;
          scheduleHTML = `<div class="schedule-badge">${escapeHTML(desc)} · ${escapeHTML(nextLbl)}</div>`;
        }
        return `
          <div class="routine-item" data-edit-id="${escapeHTML(r.id)}">
            <div class="routine-item-left">
              <div class="routine-title">${escapeHTML(r.title)}</div>
              <div class="task-meta">
                <span class="cat-tag">${escapeHTML(r.category)}</span>
                <span class="cat-tag">${escapeHTML(r.slot || 'Anytime')}</span>
                <span class="diff-dot ${escapeHTML(r.difficulty || 'medium')}">${escapeHTML(r.difficulty || 'medium')}</span>
              </div>
              ${scheduleHTML}
            </div>
            <div class="routine-right">
              <span class="stake-gain">+${gain}</span>
              <span class="stake-loss">-${loss}</span>
            </div>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('.routine-item').forEach((el) => {
      el.addEventListener('click', () => openRoutineModal(el.getAttribute('data-edit-id')));
    });
  }

  // ===== RENDER: RANK & PRESTIGE TAB =====
  function renderRankTab() {
    const info = RANK_SYSTEM.getRankForXP(state.xp);
    const nextPrestige = state.prestige + 1;
    const bonusPct = RANK_SYSTEM.getPrestigeBonusPct(state.prestige);
    const pct = Math.round(info.progress * 100);

    // Big Current Rank Showcase
    $('showcase-tier-label').textContent = info.tier.label;
    $('showcase-emblem').innerHTML = RANK_SYSTEM.renderRankSVG(info.rank.id);
    $('showcase-rank-name').textContent = info.rank.name;
    $('showcase-rank-pos').textContent = `Rank ${info.rank.id} of ${RANK_SYSTEM.RANKS.length}`;
    $('showcase-xp-fill').style.width = `${pct}%`;
    $('showcase-xp-current').textContent = `${state.xp.toLocaleString()} XP`;
    $('showcase-xp-next').textContent = info.next
      ? `${(info.next.xp - state.xp).toLocaleString()} XP to ${info.next.name}`
      : 'Max Rank Achieved';

    const sChip = $('showcase-prestige-chip');
    if (state.prestige > 0) {
      sChip.textContent = `Prestige ${RANK_SYSTEM.toRoman(state.prestige)}`;
      sChip.classList.remove('hidden');
    } else {
      sChip.classList.add('hidden');
    }

    $('prestige-card-emblem').innerHTML = RANK_SYSTEM.renderPrestigeSVG(state.prestige);
    if (state.prestige > 0) {
      $('prestige-label').textContent = `PRESTIGE ${RANK_SYSTEM.toRoman(state.prestige)} · +${bonusPct}% XP BONUS`;
      $('prestige-title').textContent = RANK_SYSTEM.getPrestigeTitle(state.prestige);
    } else {
      $('prestige-label').textContent = 'PRESTIGE STATUS';
      $('prestige-title').textContent = 'No Prestige Yet';
    }

    if (info.isMax) {
      $('prestige-desc').innerHTML = `You reached <strong>Apex Sovereign</strong>! Reset to Iron I now to earn <strong>Prestige ${RANK_SYSTEM.toRoman(nextPrestige)} (${RANK_SYSTEM.getPrestigeTitle(nextPrestige)})</strong> and +${RANK_SYSTEM.getPrestigeBonusPct(nextPrestige)}% XP.`;
      $('btn-enter-prestige').classList.remove('hidden');
    } else {
      const rem = RANK_SYSTEM.MAX_RANK.xp - state.xp;
      $('prestige-desc').innerHTML = `<strong>${rem.toLocaleString()} XP</strong> away from Apex Sovereign to unlock Prestige ${RANK_SYSTEM.toRoman(nextPrestige)} (+${RANK_SYSTEM.getPrestigeBonusPct(nextPrestige)}% XP bonus).`;
      $('btn-enter-prestige').classList.add('hidden');
    }

    const shelf = $('prestige-shelf');
    if (state.prestige > 0) {
      shelf.classList.remove('hidden');
      const badges = [];
      for (let i = 1; i <= Math.min(state.prestige, 20); i++) {
        badges.push(`<div class="shelf-badge" title="Prestige ${RANK_SYSTEM.toRoman(i)} — ${RANK_SYSTEM.getPrestigeTitle(i)}">${RANK_SYSTEM.renderPrestigeSVG(i)}</div>`);
      }
      $('prestige-shelf-icons').innerHTML = badges.join('');
    } else {
      shelf.classList.add('hidden');
    }

    // Build 40-rank ladder grouped by tier
    const ladderEl = $('rank-ladder');
    let lastTier = null;
    let html = '';
    for (const r of RANK_SYSTEM.RANKS) {
      if (r.tier !== lastTier) {
        lastTier = r.tier;
        const t = RANK_SYSTEM.TIERS[r.tier];
        html += `<div class="ladder-tier-head" style="color:${t.accent}">${t.label}</div>`;
      }
      const isCurrent = r.id === info.rank.id;
      const isUnlocked = r.id < info.rank.id;
      const statusCls = isCurrent ? 'current' : isUnlocked ? 'done' : 'locked';
      const statusTxt = isCurrent ? 'Current' : isUnlocked ? 'Cleared' : 'Locked';
      html += `
        <div class="ladder-item ${statusCls}">
          <div class="ladder-emblem">${RANK_SYSTEM.renderRankSVG(r.id)}</div>
          <div class="ladder-info">
            <div class="ladder-name">${escapeHTML(r.name)}</div>
            <div class="ladder-xp">${r.xp.toLocaleString()} XP</div>
          </div>
          <span class="ladder-status ${statusCls}">${statusTxt}</span>
        </div>
      `;
    }
    ladderEl.innerHTML = html;
  }

  // ===== RENDER: RECORD & SETTINGS TAB =====
  function renderLogTab() {
    $('stat-lifetime-xp').textContent = state.lifetimeXP.toLocaleString();
    $('stat-best-streak').textContent = `${state.bestStreak}d`;
    $('stat-completed').textContent = state.totalCompleted.toLocaleString();
    $('stat-missed-xp').textContent = `-${state.totalXPLost.toLocaleString()}`;

    // 28-day consistency heatmap
    const todayKey = STORE.getTodayKey(state);
    const cells = [];
    for (let i = -27; i <= 0; i++) {
      const k = STORE.addDays(todayKey, i);
      const dayNum = Number(k.split('-')[2]);
      const sum = state.daySummaries[k];
      const doneMap = state.completions[k] || {};
      const liveDone = Object.keys(doneMap).length;
      const scheduled = STORE.getRoutinesForDate(state, k).length;
      let cls = '';
      if (i === 0) {
        if (liveDone > 0) {
          const ratio = scheduled ? liveDone / scheduled : 1;
          cls = ratio >= 1 ? 'l4' : ratio >= 0.65 ? 'l3' : ratio >= 0.35 ? 'l2' : 'l1';
        }
        cls += ' today';
      } else if (sum) {
        if (sum.lost > 0 && sum.completed === 0) cls = 'miss';
        else if (sum.missed > 0 && sum.completed > 0) cls = 'l1';
        else if (sum.completed > 0 && sum.missed === 0) cls = 'l4';
        else if (sum.lost > 0) cls = 'miss';
      }
      cells.push(`<div class="heat-cell ${cls}" title="${k}">${dayNum}</div>`);
    }
    $('heatmap-grid').innerHTML = cells.join('');

    // Activity feed
    $('log-count').textContent = `${state.logs.length} events`;
    const actEl = $('activity-list');
    if (state.logs.length === 0) {
      actEl.innerHTML = `<div style="font-size:12.5px;color:var(--text-muted);text-align:center;padding:12px 0;">Complete a routine to start your service record.</div>`;
    } else {
      actEl.innerHTML = state.logs.slice(0, 40).map((item) => {
        let xpTxt = '';
        let xpCls = 'pos';
        if (item.type === 'gain') { xpTxt = `+${item.xp} XP`; xpCls = 'pos'; }
        else if (item.type === 'miss') { xpTxt = `${item.xp} XP`; xpCls = 'neg'; }
        else if (item.type === 'rankup') { xpTxt = 'PROMO'; xpCls = 'gold'; }
        else if (item.type === 'derank') { xpTxt = 'DERANK'; xpCls = 'neg'; }
        else if (item.type === 'prestige') { xpTxt = 'PRESTIGE'; xpCls = 'gold'; }
        return `
          <div class="activity-row">
            <div class="activity-left">
              <div class="activity-title">${escapeHTML(item.title)}</div>
              <div class="activity-date">${escapeHTML(item.date || '')}</div>
            </div>
            <span class="activity-xp ${xpCls}">${xpTxt}</span>
          </div>
        `;
      }).join('');
    }

    // Settings controls
    $('set-sound').checked = state.settings.sound !== false;
    $('set-vacation').checked = !!state.settings.vacation;
    $('set-cutoff').value = String(state.settings.cutoffHour || 0);
    $('set-penalty-mode').value = String(state.settings.penaltyMult || 1);
    $('set-notify-start').checked = !!state.settings.notifyStartEnabled;
    $('set-notify-start-time').value = state.settings.notifyStartTime || '08:30';
    $('set-notify-end').checked = !!state.settings.notifyEndEnabled;
    $('set-notify-end-time').value = state.settings.notifyEndTime || '21:00';
    $('notify-status-note').textContent = NOTIFY.getStatusText();
  }

  function renderAll() {
    renderTopbar();
    renderToday();
    renderRoutines();
    renderRankTab();
    renderLogTab();
    renderAccountCard();
  }

  // ===== AUTH & CLOUD SYNC =====
  let authMode = 'login';

  function setAuthMode(mode) {
    authMode = mode === 'signup' ? 'signup' : 'login';
    const isSignup = authMode === 'signup';
    $('auth-tab-login').classList.toggle('active', !isSignup);
    $('auth-tab-signup').classList.toggle('active', isSignup);
    $('auth-confirm-wrap').classList.toggle('hidden', !isSignup);
    $('auth-password-confirm').required = isSignup;
    $('auth-password').setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
    $('auth-submit-btn').textContent = isSignup ? 'Create Account' : 'Log In';
    $('auth-error').classList.add('hidden');
    updatePasswordMatchHint();
  }

  function updatePasswordMatchHint() {
    const hint = $('auth-match-hint');
    const pw = $('auth-password').value;
    const confirmPw = $('auth-password-confirm').value;
    if (authMode !== 'signup' || !confirmPw) {
      hint.classList.add('hidden');
      hint.classList.remove('match', 'mismatch');
      hint.textContent = '';
      return;
    }
    hint.classList.remove('hidden', 'match', 'mismatch');
    if (pw === confirmPw) {
      hint.textContent = 'Passwords match';
      hint.classList.add('match');
    } else {
      hint.textContent = 'Passwords do not match';
      hint.classList.add('mismatch');
    }
  }

  function showAuthScreen(show) {
    $('auth-screen').classList.toggle('hidden', !show);
  }

  function showAuthError(msg) {
    const el = $('auth-error');
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function renderAccountCard() {
    const session = CLOUD.getSession();
    const isAdmin = CLOUD.getUsername() === 'admin';
    const sandboxEl = $('sandbox-controls');
    if (sandboxEl) sandboxEl.classList.toggle('hidden', !isAdmin);

    const badge = $('sync-status-badge');
    const userEl = $('account-username');
    const subEl = $('account-sub');
    const btnSync = $('btn-sync-now');
    const btnPw = $('btn-change-password');
    const btnOut = $('btn-sign-out');
    const btnAuth = $('btn-open-auth');
    const btnTopbarAuth = $('btn-topbar-auth');

    if (!session) {
      badge.textContent = 'Local Only';
      badge.className = 'sync-badge';
      userEl.textContent = 'Not signed in';
      subEl.textContent = 'Log in or sign up to auto-sync your JSON save';
      btnSync.classList.add('hidden');
      btnPw.classList.add('hidden');
      btnOut.classList.add('hidden');
      btnAuth.classList.remove('hidden');
      if (btnTopbarAuth) btnTopbarAuth.classList.remove('hidden');
      return;
    }

    const username = CLOUD.getUsername();
    userEl.textContent = `@${username}`;
    btnSync.classList.remove('hidden');
    btnPw.classList.remove('hidden');
    btnOut.classList.remove('hidden');
    btnAuth.classList.add('hidden');
    if (btnTopbarAuth) btnTopbarAuth.classList.add('hidden');

    const { status, error } = CLOUD.getStatus();
    const meta = CLOUD.getSyncMeta();
    if (status === 'syncing') {
      badge.textContent = 'Syncing...';
      badge.className = 'sync-badge syncing';
      subEl.textContent = 'Uploading latest save...';
    } else if (status === 'offline') {
      badge.textContent = 'Offline';
      badge.className = 'sync-badge offline';
      subEl.textContent = 'Changes saved locally · will sync online';
    } else if (status === 'error') {
      badge.textContent = 'Sync Error';
      badge.className = 'sync-badge error';
      subEl.textContent = error || 'Could not reach Supabase';
    } else {
      badge.textContent = 'Synced';
      badge.className = 'sync-badge synced';
      subEl.textContent = meta.lastSyncedAt
        ? `Auto-sync on · last synced ${new Date(meta.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'Auto-sync enabled';
    }
  }

  async function pullCloudSaveIfAvailable(pushIfEmpty = false) {
    if (!CLOUD.getSession() || !CLOUD.isConfigured()) return;
    try {
      const row = await CLOUD.fetchSave();
      if (row && row.save_data && Array.isArray(row.save_data.routines)) {
        state = STORE.importJSON(JSON.stringify(row.save_data));
        SFX.setEnabled(state.settings.sound !== false);
        STORE.saveState(state, { skipSync: true });
        const debrief = STORE.settleElapsedDays(state);
        renderAll();
        if (debrief) showDebriefModal(debrief);
      } else if (pushIfEmpty) {
        await CLOUD.pushSave(state);
      }
    } catch (err) {
      console.warn('Cloud fetch failed', err);
    }
  }

  function bindAuthEvents() {
    $('auth-tab-login').addEventListener('click', () => setAuthMode('login'));
    $('auth-tab-signup').addEventListener('click', () => setAuthMode('signup'));
    $('auth-password').addEventListener('input', updatePasswordMatchHint);
    $('auth-password-confirm').addEventListener('input', updatePasswordMatchHint);

    $('btn-auth-offline').addEventListener('click', () => {
      CLOUD.setOfflineMode(true);
      showAuthScreen(false);
      renderAccountCard();
    });

    function openAuthModal() {
      CLOUD.setOfflineMode(false);
      setAuthMode('login');
      showAuthScreen(true);
    }

    $('btn-open-auth').addEventListener('click', openAuthModal);
    $('btn-topbar-auth').addEventListener('click', openAuthModal);

    $('btn-sync-now').addEventListener('click', async () => {
      const ok = await CLOUD.pushSave(state);
      renderAccountCard();
      showToast(ok ? 'Cloud save synced!' : 'Could not sync right now');
    });

    $('btn-sign-out').addEventListener('click', async () => {
      if (!confirm('Sign out of your cloud account? Your local copy stays on this device.')) return;
      await CLOUD.signOut();
      renderAccountCard();
      showAuthScreen(true);
      showToast('Signed out');
    });

    // Change Password modal
    function updatePwModalMatchHint() {
      const hint = $('pw-match-hint');
      const pw = $('pw-new').value;
      const confirmPw = $('pw-confirm').value;
      if (!confirmPw) {
        hint.classList.add('hidden');
        hint.classList.remove('match', 'mismatch');
        hint.textContent = '';
        return;
      }
      hint.classList.remove('hidden', 'match', 'mismatch');
      if (pw === confirmPw) {
        hint.textContent = 'Passwords match';
        hint.classList.add('match');
      } else {
        hint.textContent = 'Passwords do not match';
        hint.classList.add('mismatch');
      }
    }

    function closePasswordModal() {
      $('password-modal').classList.add('hidden');
      $('password-form').reset();
      $('pw-error').classList.add('hidden');
      updatePwModalMatchHint();
    }

    $('btn-change-password').addEventListener('click', () => {
      $('password-form').reset();
      $('pw-error').classList.add('hidden');
      updatePwModalMatchHint();
      $('password-modal').classList.remove('hidden');
      setTimeout(() => $('pw-old').focus(), 120);
    });

    $('close-password-modal').addEventListener('click', closePasswordModal);
    $('password-modal').addEventListener('click', (e) => {
      if (e.target === $('password-modal')) closePasswordModal();
    });
    $('pw-new').addEventListener('input', updatePwModalMatchHint);
    $('pw-confirm').addEventListener('input', updatePwModalMatchHint);

    $('password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('pw-error').classList.add('hidden');
      const oldPw = $('pw-old').value;
      const newPw = $('pw-new').value;
      const confirmPw = $('pw-confirm').value;
      if (newPw !== confirmPw) {
        $('pw-error').textContent = 'New passwords do not match.';
        $('pw-error').classList.remove('hidden');
        return;
      }
      const btn = $('btn-save-password');
      btn.disabled = true;
      btn.textContent = 'Updating...';
      try {
        await CLOUD.changePassword(oldPw, newPw);
        closePasswordModal();
        showToast('Password updated!');
      } catch (err) {
        $('pw-error').textContent = err.message || 'Could not update password.';
        $('pw-error').classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Update Password';
      }
    });

    $('auth-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('auth-error').classList.add('hidden');
      const username = $('auth-username').value;
      const password = $('auth-password').value;
      const confirmPw = $('auth-password-confirm').value;
      const submitBtn = $('auth-submit-btn');

      if (authMode === 'signup' && password !== confirmPw) {
        showAuthError('Passwords do not match.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = authMode === 'signup' ? 'Creating...' : 'Logging in...';

      try {
        if (authMode === 'signup') {
          await CLOUD.signUp(username, password, state);
          NOTIFY.syncPushSubscription();
          showAuthScreen(false);
          renderAll();
          showToast(`Welcome, @${CLOUD.getUsername()}!`);
        } else {
          await CLOUD.signIn(username, password);
          await pullCloudSaveIfAvailable(true);
          NOTIFY.syncPushSubscription();
          showAuthScreen(false);
          renderAll();
          showToast(`Signed in as @${CLOUD.getUsername()}`);
        }
        $('auth-password').value = '';
        $('auth-password-confirm').value = '';
      } catch (err) {
        showAuthError(err.message || 'Authentication failed.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = authMode === 'signup' ? 'Create Account' : 'Log In';
      }
    });
  }

  // ===== MODALS =====
  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-tab') === tab);
    });
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tab);
    });
    $('main-view').scrollTop = 0;
    SFX.click();
  }

  function showRankChangeModal(rank, dir) {
    const tag = $('celebrate-tag');
    const card = $('celebrate-card');
    card.classList.remove('prestige-mode');
    $('celebrate-emblem').innerHTML = RANK_SYSTEM.renderRankSVG(rank.id);
    $('celebrate-title').textContent = rank.name;
    if (dir === 'up') {
      tag.textContent = rank.id === RANK_SYSTEM.MAX_RANK.id ? 'MAX RANK REACHED' : 'RANK UP';
      tag.className = 'celebrate-tag' + (rank.id === RANK_SYSTEM.MAX_RANK.id ? ' gold' : '');
      $('celebrate-sub').textContent = rank.id === RANK_SYSTEM.MAX_RANK.id
        ? 'You conquered all 40 ranks! Enter Prestige on the Rank tab whenever you are ready.'
        : 'Consistency beats motivation. Keep stacking wins.';
      SFX.rankUp();
      launchConfetti([RANK_SYSTEM.TIERS[rank.tier].accent, '#ffffff', '#fde68a']);
    } else {
      tag.textContent = 'DERANKED';
      tag.className = 'celebrate-tag derank';
      $('celebrate-sub').textContent = 'Missed operations dropped your rank. Shake it off and climb back today.';
      SFX.derank();
    }
    $('rankup-modal').classList.remove('hidden');
  }

  function openPrestigeModal() {
    const next = state.prestige + 1;
    const roman = RANK_SYSTEM.toRoman(next);
    $('prestige-confirm-emblem').innerHTML = RANK_SYSTEM.renderPrestigeSVG(next);
    $('prestige-confirm-title').textContent = `Enter Prestige ${roman}?`;
    $('prestige-confirm-bonus').textContent = `+${RANK_SYSTEM.getPrestigeBonusPct(next)}% XP`;
    $('prestige-modal').classList.remove('hidden');
  }

  function executePrestige() {
    const info = RANK_SYSTEM.getRankForXP(state.xp);
    if (!info.isMax) return;
    const todayKey = STORE.getTodayKey(state);
    state.prestige += 1;
    state.xp = 0;
    state.prestigeHistory.push({ level: state.prestige, date: todayKey });
    STORE.pushLog(state, {
      type: 'prestige',
      title: `Entered Prestige ${RANK_SYSTEM.toRoman(state.prestige)} — ${RANK_SYSTEM.getPrestigeTitle(state.prestige)}`,
      xp: 0,
      date: todayKey,
    });
    STORE.saveState(state);
    $('prestige-modal').classList.add('hidden');
    renderAll();

    // Celebrate prestige
    const card = $('celebrate-card');
    card.classList.add('prestige-mode');
    $('celebrate-tag').textContent = 'PRESTIGE UNLOCKED';
    $('celebrate-tag').className = 'celebrate-tag gold';
    $('celebrate-emblem').innerHTML = RANK_SYSTEM.renderPrestigeSVG(state.prestige);
    $('celebrate-title').textContent = `Prestige ${RANK_SYSTEM.toRoman(state.prestige)}`;
    $('celebrate-sub').textContent = `Title earned: ${RANK_SYSTEM.getPrestigeTitle(state.prestige)} · Permanent +${RANK_SYSTEM.getPrestigeBonusPct(state.prestige)}% XP bonus active!`;
    $('rankup-modal').classList.remove('hidden');
    SFX.prestige();
    launchConfetti(['#ffe58f', '#f59e0b', '#ffffff', '#fb7185']);
  }

  function showDebriefModal(debrief) {
    if (!debrief) return;
    $('debrief-tag').textContent = debrief.vacation ? 'REST MODE SUMMARY' : 'DAILY DEBRIEF';
    $('debrief-title').textContent = debrief.daysSettled === 1
      ? 'Yesterday Settled'
      : `${debrief.daysSettled} Days Settled`;
    const net = debrief.earned - debrief.lost;
    $('debrief-summary').innerHTML = `
      <div class="debrief-stat"><strong style="color:var(--green)">+${debrief.earned}</strong><span>Earned</span></div>
      <div class="debrief-stat"><strong style="color:var(--red)">-${debrief.lost}</strong><span>Missed XP</span></div>
      <div class="debrief-stat"><strong>${net >= 0 ? '+' : ''}${net}</strong><span>Net XP</span></div>
    `;
    const listEl = $('debrief-list');
    if (debrief.missed.length === 0) {
      listEl.innerHTML = `<div style="text-align:center;color:var(--green);font-weight:700;padding:10px 0;">Zero missed routines! Streak intact 🔥</div>`;
    } else {
      listEl.innerHTML = debrief.missed.slice(0, 12).map((m) => `
        <div class="debrief-row">
          <span>${escapeHTML(m.title)}</span>
          <span>-${m.loss} XP</span>
        </div>
      `).join('');
      SFX.penalty();
    }
    if (debrief.deranked) {
      listEl.innerHTML += `<div style="text-align:center;color:var(--red);font-size:12.5px;font-weight:800;margin-top:6px;">Deranked: ${escapeHTML(debrief.oldRank.name)} → ${escapeHTML(debrief.newRank.name)}</div>`;
    }
    $('debrief-modal').classList.remove('hidden');
  }

  // ===== ROUTINE FORM MODAL =====
  function setFormDays(daysArr) {
    document.querySelectorAll('#rt-days .day-toggle').forEach((btn) => {
      const d = Number(btn.getAttribute('data-day'));
      btn.classList.toggle('active', daysArr.includes(d));
    });
  }

  function getFormDays() {
    const out = [];
    document.querySelectorAll('#rt-days .day-toggle.active').forEach((btn) => {
      out.push(Number(btn.getAttribute('data-day')));
    });
    return out;
  }

  function setFormDifficulty(diff) {
    const safeDiff = STORE.DIFFICULTY_XP[diff] ? diff : 'medium';
    document.querySelectorAll('#rt-diff-grid .diff-card').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-diff') === safeDiff);
    });
    const effGain = STORE.getEffectiveGain(state, { difficulty: safeDiff });
    const effLoss = STORE.getEffectiveLoss(state, { difficulty: safeDiff });
    $('rt-preview-gain').textContent = `+${effGain} XP`;
    $('rt-preview-loss').textContent = `-${effLoss} XP`;
  }

  function updateScheduleFormUI() {
    const type = $('rt-schedule-type').value;
    const isWeekly = type === 'weekly';
    const isInterval = type === 'interval';
    $('rt-weekly-group').classList.toggle('hidden', !isWeekly);
    $('rt-anchor-group').classList.remove('hidden');
    $('rt-interval-wrap').classList.toggle('hidden', !isInterval);
    $('rt-anchor-label').textContent = type === 'once' ? 'Scheduled Date' : 'Starting On';

    const todayKey = STORE.getTodayKey(state);
    const anchor = $('rt-anchor-date').value || todayKey;
    const intervalDays = Math.max(2, Math.floor(Number($('rt-interval-days').value) || 10));
    const days = isWeekly ? getFormDays() : [];
    const previewObj = { scheduleType: type, anchorDate: anchor, intervalDays, days };
    const upcoming = STORE.getNextOccurrences(previewObj, todayKey, 3);
    if (type === 'once') {
      $('rt-schedule-preview').textContent = anchor < todayKey
        ? 'Pick today or a future date for a one-time task.'
        : `Scheduled once on ${STORE.formatFriendlyDate(anchor)}.`;
    } else if (isWeekly && days.length === 0) {
      $('rt-schedule-preview').textContent = 'Pick at least one day of the week.';
    } else if (upcoming.length > 0) {
      const formatted = upcoming.map((k) => STORE.formatShortDate(k)).join(' · ');
      const endHint = (type === 'monthly' || type === 'quarterly') && Number(anchor.split('-')[2]) >= 29
        ? ' (uses last day on shorter months)'
        : '';
      $('rt-schedule-preview').textContent = `Next dates: ${formatted}${endHint}`;
    } else {
      $('rt-schedule-preview').textContent = 'Choose a valid start date.';
    }
  }

  function openRoutineModal(id = null) {
    editingRoutineId = id;
    const isEdit = Boolean(id);
    const todayKey = STORE.getTodayKey(state);
    $('routine-modal-title').textContent = isEdit ? 'Edit Routine' : 'New Routine';
    $('btn-delete-routine').classList.toggle('hidden', !isEdit);
    $('quick-templates').classList.toggle('hidden', isEdit);

    if (isEdit) {
      const r = state.routines.find((x) => x.id === id);
      if (!r) return;
      $('rt-id').value = r.id;
      $('rt-title').value = r.title;
      $('rt-category').value = r.category || 'Self-Care';
      $('rt-slot').value = r.slot || 'Anytime';
      $('rt-note').value = r.note || '';
      $('rt-schedule-type').value = r.scheduleType || 'weekly';
      $('rt-anchor-date').value = r.anchorDate || todayKey;
      $('rt-interval-days').value = String(r.intervalDays || 10);
      setFormDays(r.days || [0, 1, 2, 3, 4, 5, 6]);
      setFormDifficulty(r.difficulty || 'medium');
    } else {
      $('rt-id').value = '';
      $('rt-title').value = '';
      $('rt-category').value = 'Self-Care';
      $('rt-slot').value = 'Anytime';
      $('rt-note').value = '';
      $('rt-schedule-type').value = 'weekly';
      $('rt-anchor-date').value = todayKey;
      $('rt-interval-days').value = '10';
      setFormDays([0, 1, 2, 3, 4, 5, 6]);
      setFormDifficulty('medium');
    }

    updateScheduleFormUI();
    $('routine-modal').classList.remove('hidden');
    setTimeout(() => $('rt-title').focus(), 120);
  }

  function closeRoutineModal() {
    $('routine-modal').classList.add('hidden');
    editingRoutineId = null;
  }

  function handleSaveRoutine(e) {
    e.preventDefault();
    const title = $('rt-title').value.trim();
    if (!title) return;
    const todayKey = STORE.getTodayKey(state);
    const scheduleType = $('rt-schedule-type').value || 'weekly';
    const days = scheduleType === 'weekly' ? getFormDays() : [];
    if (scheduleType === 'weekly' && days.length === 0) {
      showToast('Pick at least one day of the week.');
      return;
    }
    const anchorDate = $('rt-anchor-date').value || todayKey;
    const intervalDays = Math.max(2, Math.min(365, Math.floor(Number($('rt-interval-days').value) || 10)));
    if (scheduleType === 'once' && anchorDate < todayKey) {
      showToast('Choose today or a future date.');
      return;
    }

    const activeDiff = document.querySelector('#rt-diff-grid .diff-card.active');
    const difficulty = activeDiff ? activeDiff.getAttribute('data-diff') : 'medium';
    const tierXP = STORE.getTierXP(difficulty); // Always locked to difficulty tier
    const payload = {
      title,
      category: $('rt-category').value,
      slot: $('rt-slot').value,
      note: $('rt-note').value.trim(),
      scheduleType,
      days,
      anchorDate,
      intervalDays,
      difficulty,
      gainXP: tierXP.gainXP,
      lossXP: tierXP.lossXP,
    };

    if (editingRoutineId) {
      const idx = state.routines.findIndex((r) => r.id === editingRoutineId);
      if (idx !== -1) state.routines[idx] = { ...state.routines[idx], ...payload };
      showToast('Routine updated');
    } else {
      state.routines.push({
        id: STORE.createId(),
        ...payload,
        createdDate: todayKey,
      });
      showToast('Routine added');
    }

    STORE.saveState(state);
    closeRoutineModal();
    renderAll();
  }

  function handleDeleteRoutine() {
    if (!editingRoutineId) return;
    state.routines = state.routines.filter((r) => r.id !== editingRoutineId);
    STORE.saveState(state);
    closeRoutineModal();
    renderAll();
    showToast('Routine deleted');
  }

  // ===== EVENT WIRING =====
  function bindEvents() {
    // Bottom nav
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // Quick add buttons
    $('btn-quick-add').addEventListener('click', () => openRoutineModal());
    $('btn-add-routine').addEventListener('click', () => openRoutineModal());
    $('close-routine-modal').addEventListener('click', closeRoutineModal);
    $('routine-modal').addEventListener('click', (e) => {
      if (e.target === $('routine-modal')) closeRoutineModal();
    });

    // Today filter segmented buttons
    document.querySelectorAll('#today-filter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        todayFilter = btn.getAttribute('data-filter');
        document.querySelectorAll('#today-filter .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderToday();
      });
    });

    // Routines day filter
    document.querySelectorAll('#routines-day-filter .day-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        routineDayFilter = btn.getAttribute('data-day');
        document.querySelectorAll('#routines-day-filter .day-pill').forEach((b) => b.classList.toggle('active', b === btn));
        renderRoutines();
      });
    });

    // Routine form controls
    $('routine-form').addEventListener('submit', handleSaveRoutine);
    $('btn-delete-routine').addEventListener('click', handleDeleteRoutine);

    document.querySelectorAll('#rt-days .day-toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        updateScheduleFormUI();
      });
    });

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = btn.getAttribute('data-preset');
        if (p === 'all') setFormDays([0, 1, 2, 3, 4, 5, 6]);
        if (p === 'weekdays') setFormDays([1, 2, 3, 4, 5]);
        if (p === 'weekends') setFormDays([0, 6]);
        updateScheduleFormUI();
      });
    });

    $('rt-schedule-type').addEventListener('change', updateScheduleFormUI);
    $('rt-anchor-date').addEventListener('change', updateScheduleFormUI);
    $('rt-interval-days').addEventListener('input', updateScheduleFormUI);
    $('btn-anchor-today').addEventListener('click', () => {
      $('rt-anchor-date').value = STORE.getTodayKey(state);
      updateScheduleFormUI();
    });

    document.querySelectorAll('#rt-diff-grid .diff-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        setFormDifficulty(btn.getAttribute('data-diff'));
      });
    });

    document.querySelectorAll('#quick-templates .tpl-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        $('rt-title').value = chip.getAttribute('data-title');
        $('rt-category').value = chip.getAttribute('data-cat');
        $('rt-slot').value = chip.getAttribute('data-slot');
        setFormDifficulty(chip.getAttribute('data-diff'));
      });
    });

    // Prestige & Celebrate modals
    $('hero-prestige-cta').addEventListener('click', openPrestigeModal);
    $('btn-enter-prestige').addEventListener('click', openPrestigeModal);
    $('btn-cancel-prestige').addEventListener('click', () => $('prestige-modal').classList.add('hidden'));
    $('btn-confirm-prestige').addEventListener('click', executePrestige);
    $('btn-close-celebrate').addEventListener('click', () => $('rankup-modal').classList.add('hidden'));
    $('btn-close-debrief').addEventListener('click', () => $('debrief-modal').classList.add('hidden'));

    // Resume from rest mode banner
    $('btn-resume-vacation').addEventListener('click', () => {
      state.settings.vacation = false;
      STORE.saveState(state);
      renderAll();
      showToast('Rest Mode off — penalties active');
    });

    // Settings
    $('set-sound').addEventListener('change', (e) => {
      state.settings.sound = e.target.checked;
      SFX.setEnabled(state.settings.sound);
      STORE.saveState(state);
      if (state.settings.sound) SFX.click();
    });

    $('set-vacation').addEventListener('change', (e) => {
      state.settings.vacation = e.target.checked;
      STORE.saveState(state);
      renderAll();
      showToast(state.settings.vacation ? 'Rest Mode enabled' : 'Rest Mode disabled');
    });

    $('set-cutoff').addEventListener('change', (e) => {
      state.settings.cutoffHour = Number(e.target.value) || 0;
      STORE.saveState(state);
      updateResetTimer();
    });

    async function handleNotifyToggle(settingKey, checkboxEl) {
      if (checkboxEl.checked) {
        const res = await NOTIFY.enableNotifications();
        if (!res.ok) {
          checkboxEl.checked = false;
          state.settings[settingKey] = false;
          STORE.saveState(state);
          $('notify-status-note').textContent = NOTIFY.getStatusText();
          showToast(res.reason || 'Could not enable notifications');
          return;
        }
      }
      state.settings[settingKey] = checkboxEl.checked;
      state.settings.timezone = (Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
      STORE.saveState(state);
      $('notify-status-note').textContent = NOTIFY.getStatusText();
      if (checkboxEl.checked) NOTIFY.checkLocalReminders(state);
    }

    $('set-notify-start').addEventListener('change', (e) => handleNotifyToggle('notifyStartEnabled', e.target));
    $('set-notify-end').addEventListener('change', (e) => handleNotifyToggle('notifyEndEnabled', e.target));
    $('set-notify-start-time').addEventListener('change', (e) => {
      state.settings.notifyStartTime = e.target.value || '08:30';
      state.settings.timezone = (Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
      STORE.saveState(state);
    });
    $('set-notify-end-time').addEventListener('change', (e) => {
      state.settings.notifyEndTime = e.target.value || '21:00';
      state.settings.timezone = (Intl.DateTimeFormat && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
      STORE.saveState(state);
    });
    $('btn-test-notify').addEventListener('click', async () => {
      const res = await NOTIFY.sendTestNotification();
      $('notify-status-note').textContent = NOTIFY.getStatusText();
      showToast(res.ok ? 'Test notification sent!' : (res.reason || 'Notification blocked'));
    });

    $('set-penalty-mode').addEventListener('change', (e) => {
      state.settings.penaltyMult = Number(e.target.value) || 1;
      STORE.saveState(state);
      renderAll();
    });

    // Export / Import backup
    $('btn-export-data').addEventListener('click', () => {
      const blob = new Blob([STORE.exportJSON(state)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rankup-backup-${STORE.getTodayKey(state)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup exported');
    });

    $('btn-import-data').addEventListener('click', () => $('import-file-input').click());
    $('import-file-input').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          state = STORE.importJSON(String(reader.result));
          SFX.setEnabled(state.settings.sound !== false);
          STORE.saveState(state);
          renderAll();
          showToast('Backup restored!');
        } catch (err) {
          showToast(err.message || 'Could not import file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Clear tasks / reset all
    $('btn-clear-tasks').addEventListener('click', () => {
      if (!confirm('Remove all routine tasks? Your rank and XP will stay.')) return;
      state.routines = [];
      STORE.saveState(state);
      renderAll();
      showToast('All tasks cleared');
    });

    $('btn-reset-all').addEventListener('click', () => {
      if (!confirm('Reset XP, ranks, Prestige, streaks, and history? This cannot be undone.')) return;
      const cutoff = Number($('set-cutoff').value) || 0;
      const soundOn = $('set-sound').checked;
      const freshToday = STORE.getTodayKey({ settings: { cutoffHour: cutoff }, dayOffset: 0 });
      const kept = state.routines.length
        ? state.routines.map((r) => ({ ...r, createdDate: freshToday }))
        : null;
      state = STORE.createFreshState(kept);
      state.settings.sound = soundOn;
      state.settings.cutoffHour = cutoff;
      state.lastProcessedDate = freshToday;
      STORE.saveState(state);
      renderAll();
      showToast('Progress reset to Iron I');
    });

    // Streak pill opens Record tab
    $('streak-badge').addEventListener('click', () => switchTab('log'));

    // Sandbox test controls (admin only)
    $('btn-sim-next-day').addEventListener('click', () => {
      if (CLOUD.getUsername() !== 'admin') return;
      state.dayOffset = (state.dayOffset || 0) + 1;
      const debrief = STORE.settleElapsedDays(state);
      renderAll();
      if (debrief) showDebriefModal(debrief);
      else showToast('Advanced to next day');
    });

    $('btn-sim-xp').addEventListener('click', () => {
      if (CLOUD.getUsername() !== 'admin') return;
      const oldRank = RANK_SYSTEM.getRankForXP(state.xp).rank;
      state.xp += 500;
      state.lifetimeXP += 500;
      STORE.pushLog(state, {
        type: 'gain',
        title: 'Sandbox Test XP',
        xp: 500,
        date: STORE.getTodayKey(state),
      });
      STORE.saveState(state);
      const newRank = RANK_SYSTEM.getRankForXP(state.xp).rank;
      renderAll();
      if (newRank.id > oldRank.id) showRankChangeModal(newRank, 'up');
      else showToast('+500 test XP added');
    });

    $('btn-sim-max-rank').addEventListener('click', () => {
      if (CLOUD.getUsername() !== 'admin') return;
      const need = RANK_SYSTEM.MAX_RANK.xp - state.xp;
      if (need <= 0) {
        showToast('Already at Apex Sovereign!');
        return;
      }
      state.xp = RANK_SYSTEM.MAX_RANK.xp;
      state.lifetimeXP += need;
      STORE.saveState(state);
      renderAll();
      showRankChangeModal(RANK_SYSTEM.MAX_RANK, 'up');
    });

    // Keyboard Escape to close modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeRoutineModal();
        $('password-modal').classList.add('hidden');
        $('rankup-modal').classList.add('hidden');
        $('prestige-modal').classList.add('hidden');
        $('debrief-modal').classList.add('hidden');
      }
    });
  }

  // ===== INIT =====
  function init() {
    STORE.setOnSave((savedState) => CLOUD.scheduleAutoSync(savedState));
    CLOUD.onStatusChange(() => renderAccountCard());

    window.addEventListener('online', () => CLOUD.flushPending(state));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') CLOUD.flushPending(state);
    });

    // Process any missed days since last visit
    const debrief = STORE.settleElapsedDays(state);
    bindEvents();
    bindAuthEvents();
    renderAll();

    if (CLOUD.getSession()) {
      showAuthScreen(false);
      NOTIFY.syncPushSubscription();
      if (CLOUD.getSyncMeta().dirty) {
        CLOUD.flushPending(state);
      } else {
        pullCloudSaveIfAvailable(false);
      }
    } else if (!CLOUD.isOfflineMode()) {
      showAuthScreen(true);
    }

    NOTIFY.checkLocalReminders(state);

    // Update countdown every 30s and check for natural midnight rollover
    setInterval(() => {
      const rolled = STORE.settleElapsedDays(state);
      if (rolled) {
        renderAll();
        showDebriefModal(rolled);
      } else {
        updateResetTimer();
      }
      NOTIFY.checkLocalReminders(state);
    }, 30000);

    if (debrief) {
      setTimeout(() => showDebriefModal(debrief), 250);
    }

    // Register offline service worker (safe to skip on file://)
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(() => { });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
