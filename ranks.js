// Original 26-rank, 8-tier solo progression ladder + Prestige medallions
(function (global) {
  const TIERS = {
    iron: {
      label: 'Iron Tier',
      accent: '#9098a6',
      accent2: '#c4cbd6',
      glow: 'rgba(144, 152, 166, 0.28)',
      bg1: '#23262e',
      bg2: '#0f1116',
      metal1: '#c6cdd8',
      metal2: '#5c6473',
    },
    silver: {
      label: 'Silver Tier',
      accent: '#cbd5e1',
      accent2: '#f8fafc',
      glow: 'rgba(203, 213, 225, 0.34)',
      bg1: '#273347',
      bg2: '#101622',
      metal1: '#f8fafc',
      metal2: '#8fa3bd',
    },
    gold: {
      label: 'Gold Tier',
      accent: '#f0b83e',
      accent2: '#ffe58f',
      glow: 'rgba(240, 184, 62, 0.36)',
      bg1: '#33260f',
      bg2: '#16120b',
      metal1: '#fff1ad',
      metal2: '#b87615',
    },
    diamond: {
      label: 'Diamond Tier',
      accent: '#67e8f9',
      accent2: '#e0f2fe',
      glow: 'rgba(103, 232, 249, 0.40)',
      bg1: '#102e3e',
      bg2: '#081521',
      metal1: '#ecfeff',
      metal2: '#22d3ee',
    },
    emerald: {
      label: 'Emerald Tier',
      accent: '#34d399',
      accent2: '#a7f3d0',
      glow: 'rgba(52, 211, 153, 0.38)',
      bg1: '#0c2f24',
      bg2: '#071712',
      metal1: '#d1fae5',
      metal2: '#059669',
    },
    guardian: {
      label: 'Sentinel Tier',
      accent: '#60a5fa',
      accent2: '#bae6fd',
      glow: 'rgba(96, 165, 250, 0.38)',
      bg1: '#122645',
      bg2: '#091224',
      metal1: '#dbeafe',
      metal2: '#2563eb',
    },
    eagle: {
      label: 'Stormwing Tier',
      accent: '#c084fc',
      accent2: '#f0abfc',
      glow: 'rgba(192, 132, 252, 0.38)',
      bg1: '#2b1642',
      bg2: '#110c1c',
      metal1: '#f5d0fe',
      metal2: '#9333ea',
    },
    global: {
      label: 'Zenith Tier',
      accent: '#fbbf24',
      accent2: '#fff3b0',
      glow: 'rgba(251, 191, 36, 0.48)',
      bg1: '#3b240b',
      bg2: '#130e08',
      metal1: '#fff9d6',
      metal2: '#d97706',
    },
  };

  // 26 ranks across 8 tiers: Iron -> Silver -> Gold -> Diamond -> Emerald -> Sentinel -> Stormwing -> Zenith
  const RANKS = [
    { id: 1,  name: 'Iron I',               short: 'IR1', xp: 0,     tier: 'iron',     motif: 'chevrons',    count: 1 },
    { id: 2,  name: 'Iron II',              short: 'IR2', xp: 150,   tier: 'iron',     motif: 'chevrons',    count: 2 },
    { id: 3,  name: 'Iron III',             short: 'IR3', xp: 320,   tier: 'iron',     motif: 'chevrons',    count: 3 },
    { id: 4,  name: 'Iron IV',              short: 'IR4', xp: 520,   tier: 'iron',     motif: 'chevrons',    count: 4 },
    { id: 5,  name: 'Silver I',             short: 'SV1', xp: 760,   tier: 'silver',   motif: 'chevrons',    count: 2 },
    { id: 6,  name: 'Silver II',            short: 'SV2', xp: 1040,  tier: 'silver',   motif: 'chevrons',    count: 3 },
    { id: 7,  name: 'Steel Initiate',       short: 'SI',  xp: 1360,  tier: 'silver',   motif: 'silverElite', count: 1 },
    { id: 8,  name: 'Steel Vanguard',       short: 'SV',  xp: 1720,  tier: 'silver',   motif: 'silverElite', count: 2 },
    { id: 9,  name: 'Gold I',               short: 'GD1', xp: 2140,  tier: 'gold',     motif: 'stars',       count: 1 },
    { id: 10, name: 'Gold II',              short: 'GD2', xp: 2600,  tier: 'gold',     motif: 'stars',       count: 2 },
    { id: 11, name: 'Gold III',             short: 'GD3', xp: 3120,  tier: 'gold',     motif: 'stars',       count: 3 },
    { id: 12, name: 'Solar Striker',        short: 'SS',  xp: 3700,  tier: 'gold',     motif: 'stars',       count: 4 },
    { id: 13, name: 'Diamond I',            short: 'DM1', xp: 4340,  tier: 'diamond',  motif: 'diamond',     count: 1 },
    { id: 14, name: 'Diamond II',           short: 'DM2', xp: 5040,  tier: 'diamond',  motif: 'diamond',     count: 2 },
    { id: 15, name: 'Diamond III',          short: 'DM3', xp: 5800,  tier: 'diamond',  motif: 'diamond',     count: 3 },
    { id: 16, name: 'Emerald I',            short: 'EM1', xp: 6620,  tier: 'emerald',  motif: 'emerald',     count: 1 },
    { id: 17, name: 'Emerald II',           short: 'EM2', xp: 7500,  tier: 'emerald',  motif: 'emerald',     count: 2 },
    { id: 18, name: 'Emerald III',          short: 'EM3', xp: 8450,  tier: 'emerald',  motif: 'emerald',     count: 3 },
    { id: 19, name: 'Sentinel I',           short: 'SN1', xp: 9480,  tier: 'guardian', motif: 'guardian',    count: 1 },
    { id: 20, name: 'Sentinel II',          short: 'SN2', xp: 10580, tier: 'guardian', motif: 'guardian',    count: 2 },
    { id: 21, name: 'Sentinel Prime',       short: 'SNP', xp: 11760, tier: 'guardian', motif: 'guardian',    count: 3 },
    { id: 22, name: 'High Warden',          short: 'HW',  xp: 13020, tier: 'guardian', motif: 'dmg',         count: 1 },
    { id: 23, name: 'Stormwing',            short: 'SW',  xp: 14380, tier: 'eagle',    motif: 'eagle',       count: 1 },
    { id: 24, name: 'Stormwing Ascendant',  short: 'SWA', xp: 15850, tier: 'eagle',    motif: 'eagle',       count: 2 },
    { id: 25, name: 'Sovereign',            short: 'SOV', xp: 17450, tier: 'global',   motif: 'supreme',     count: 1 },
    { id: 26, name: 'Apex Sovereign',       short: 'APX', xp: 19200, tier: 'global',   motif: 'global',      count: 1 },
  ];

  const MAX_RANK = RANKS[RANKS.length - 1];

  const PRESTIGE_TITLES = [
    'Unprestiged',
    'Veteran',
    'Relentless',
    'Iron Will',
    'Disciplined',
    'Phantom',
    'Unstoppable',
    'Commander',
    'Ascendant',
    'Mythic',
    'Immortal',
  ];

  const PRESTIGE_PALETTES = [
    { c1: '#ffe58f', c2: '#d97706', rim: '#f59e0b', core: '#2b1b06' }, // I
    { c1: '#e0f2fe', c2: '#0284c7', rim: '#38bdf8', core: '#082338' }, // II
    { c1: '#dcfce7', c2: '#16a34a', rim: '#4ade80', core: '#062b16' }, // III
    { c1: '#f3e8ff', c2: '#9333ea', rim: '#c084fc', core: '#220b38' }, // IV
    { c1: '#ffe4e6', c2: '#e11d48', rim: '#fb7185', core: '#350816' }, // V
    { c1: '#ffedd5', c2: '#ea580c', rim: '#fb923c', core: '#331507' }, // VI
    { c1: '#ccfbf1', c2: '#0d9488', rim: '#2dd4bf', core: '#062824' }, // VII
    { c1: '#e2e8f0', c2: '#475569', rim: '#cbd5e1', core: '#111827' }, // VIII
    { c1: '#fef08a', c2: '#dc2626', rim: '#facc15', core: '#2f0a0a' }, // IX
    { c1: '#ffffff', c2: '#f59e0b', rim: '#fde68a', core: '#1c1917' }, // X
  ];

  function toRoman(num) {
    if (num <= 0) return '';
    const map = [
      [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
      [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
    ];
    let n = num;
    let out = '';
    for (const [val, sym] of map) {
      while (n >= val) { out += sym; n -= val; }
    }
    return out;
  }

  function getPrestigeBonusPct(prestige) {
    return Math.min(prestige * 5, 50); // +5% XP per prestige, capped at +50%
  }

  function getPrestigeTitle(prestige) {
    if (prestige <= 0) return 'No Prestige Yet';
    if (prestige < PRESTIGE_TITLES.length) return PRESTIGE_TITLES[prestige];
    return `Master Prestige ${toRoman(prestige)}`;
  }

  function getRankForXP(xp) {
    const safeXP = Math.max(0, Math.floor(xp));
    let current = RANKS[0];
    for (let i = 0; i < RANKS.length; i++) {
      if (safeXP >= RANKS[i].xp) current = RANKS[i];
      else break;
    }
    const idx = current.id - 1;
    const next = RANKS[idx + 1] || null;
    const tier = TIERS[current.tier];
    const progress = next
      ? Math.min(1, Math.max(0, (safeXP - current.xp) / (next.xp - current.xp)))
      : 1;
    return { rank: current, next, tier, progress, isMax: !next };
  }

  // Helper to draw a crisp 5-point star path
  function starPath(cx, cy, rOuter, rInner) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1) + ' ';
    }
    return d + 'Z';
  }

  // Generates a bespoke wide metallic rank plate SVG
  function renderRankSVG(rankId) {
    const r = RANKS.find((x) => x.id === rankId) || RANKS[0];
    const t = TIERS[r.tier];
    const gid = `rg_${r.id}_${Math.random().toString(36).slice(2, 6)}`;

    let inner = '';
    if (r.motif === 'chevrons') {
      const step = 12;
      const startX = 28 + (4 - r.count) * 6;
      for (let i = 0; i < r.count; i++) {
        const x = startX + i * step;
        inner += `<path d="M${x} 16 L${x + 12} 32 L${x} 48 L${x + 7} 48 L${x + 19} 32 L${x + 7} 16 Z" fill="url(#${gid}m)" stroke="${t.bg2}" stroke-width="0.8"/>`;
      }
      // Subtle flank wings
      inner += `<path d="M98 20 L122 20 L116 26 L98 26 Z M98 30 L118 30 L112 35 L98 35 Z M98 40 L112 40 L107 44 L98 44 Z" fill="url(#${gid}m)" opacity="0.55"/>`;
    } else if (r.motif === 'silverElite') {
      const s = starPath(38, 32, 11, 4.5);
      inner += `<path d="${s}" fill="url(#${gid}m)"/>`;
      inner += `<path d="M56 17 L68 32 L56 47 L63 47 L75 32 L63 17 Z" fill="url(#${gid}m)"/>`;
      inner += `<path d="M72 17 L84 32 L72 47 L79 47 L91 32 L79 17 Z" fill="url(#${gid}m)"/>`;
      if (r.count === 2) {
        inner += `<path d="M88 17 L100 32 L88 47 L95 47 L107 32 L95 17 Z" fill="url(#${gid}m)"/>`;
        inner += `<path d="M18 22 H26 V26 H18 Z M18 30 H24 V34 H18 Z M18 38 H26 V42 H18 Z" fill="url(#${gid}m)" opacity="0.7"/>`;
      }
    } else if (r.motif === 'stars') {
      if (r.count <= 3) {
        const gap = 26;
        const start = 70 - ((r.count - 1) * gap) / 2;
        for (let i = 0; i < r.count; i++) {
          inner += `<path d="${starPath(start + i * gap, 32, 11, 4.6)}" fill="url(#${gid}m)" stroke="#4a2e04" stroke-width="0.9"/>`;
        }
        // Horizontal bars framing stars
        inner += `<path d="M12 29 H26 V35 H12 Z M114 29 H128 V35 H114 Z" fill="url(#${gid}m)" opacity="0.75"/>`;
      } else {
        // Solar Striker: 4 stars + laurel accents
        const xs = [34, 58, 82, 106];
        for (const x of xs) {
          inner += `<path d="${starPath(x, 32, 10.5, 4.4)}" fill="url(#${gid}m)" stroke="#4a2e04" stroke-width="0.9"/>`;
        }
        inner += `<path d="M18 16 C10 24, 10 40, 18 48 M122 16 C130 24, 130 40, 122 48" stroke="url(#${gid}m)" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      }
    } else if (r.motif === 'diamond') {
      // Faceted icy diamond prism(s) + crisp flank bars
      const gap = 30;
      const start = 70 - ((r.count - 1) * gap) / 2;
      for (let i = 0; i < r.count; i++) {
        const cx = start + i * gap;
        inner += `<polygon points="${cx},14 ${cx + 12},32 ${cx},50 ${cx - 12},32" fill="url(#${gid}m)" stroke="#083344" stroke-width="1"/>`;
        inner += `<polygon points="${cx},14 ${cx + 6},32 ${cx},50 ${cx - 6},32" fill="#ecfeff" opacity="0.45"/>`;
        inner += `<polygon points="${cx},14 ${cx + 12},32 ${cx},27 ${cx - 12},32" fill="#ffffff" opacity="0.55"/>`;
      }
      inner += `<path d="M14 29 H26 L22 32 L26 35 H14 Z M126 29 H114 L118 32 L114 35 H126 Z" fill="url(#${gid}m)" opacity="0.8"/>`;
      if (r.count === 3) {
        inner += `<path d="M22 17 L14 32 L22 47 M118 17 L126 32 L118 47" stroke="#e0f2fe" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.7"/>`;
      }
    } else if (r.motif === 'emerald') {
      // Octagonal emerald-cut gem(s) + jewel inner facets + laurel wings
      const gap = 32;
      const start = 70 - ((r.count - 1) * gap) / 2;
      for (let i = 0; i < r.count; i++) {
        const cx = start + i * gap;
        inner += `<polygon points="${cx - 7},16 ${cx + 7},16 ${cx + 13},22 ${cx + 13},42 ${cx + 7},48 ${cx - 7},48 ${cx - 13},42 ${cx - 13},22" fill="url(#${gid}m)" stroke="#064e3b" stroke-width="1"/>`;
        inner += `<polygon points="${cx - 4.5},21 ${cx + 4.5},21 ${cx + 8},25 ${cx + 8},39 ${cx + 4.5},43 ${cx - 4.5},43 ${cx - 8},39 ${cx - 8},25" fill="#065f46" stroke="#a7f3d0" stroke-width="1" opacity="0.85"/>`;
        inner += `<path d="M${cx - 5} 23 L${cx + 4} 23 L${cx - 2} 35 Z" fill="#ecfdf5" opacity="0.5"/>`;
      }
      inner += `<path d="M20 15 C11 23, 11 41, 20 49 M120 15 C129 23, 129 41, 120 49" stroke="${r.count === 3 ? '#fde68a' : 'url(#' + gid + 'm)'}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    } else if (r.motif === 'guardian') {
      // Crossed tactical blades / chevrons + laurel
      inner += `<path d="M26 44 L52 18 L57 23 L31 49 Z M52 44 L26 18 L21 23 L47 49 Z" fill="url(#${gid}m)" opacity="0.28"/>`;
      // Laurel wreath left & right
      inner += `<path d="M36 15 C20 22, 20 42, 36 49 M104 15 C120 22, 120 42, 104 49" stroke="url(#${gid}m)" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
      if (r.count === 1) {
        inner += `<path d="M70 14 L84 32 L70 50 L56 32 Z" fill="url(#${gid}m)" stroke="${t.bg2}" stroke-width="1"/>`;
        inner += `<path d="${starPath(70, 32, 7.5, 3.2)}" fill="${t.bg2}"/>`;
      } else if (r.count === 2) {
        inner += `<path d="M56 17 L69 32 L56 47 L43 32 Z M84 17 L97 32 L84 47 L71 32 Z" fill="url(#${gid}m)"/>`;
      } else {
        inner += `<path d="M44 43 L96 19 L99 24 L47 48 Z M96 43 L44 19 L41 24 L93 48 Z" fill="url(#${gid}m)"/>`;
        inner += `<path d="${starPath(70, 19, 7, 3)}" fill="url(#${gid}m)"/>`;
      }
    } else if (r.motif === 'dmg') {
      // Bold central star burst inside octagonal badge
      inner += `<polygon points="70,8 92,16 102,32 92,48 70,56 48,48 38,32 48,16" fill="rgba(56,189,248,0.18)" stroke="url(#${gid}m)" stroke-width="2.6"/>`;
      inner += `<path d="${starPath(70, 32, 15, 6)}" fill="url(#${gid}m)" stroke="${t.bg2}" stroke-width="1"/>`;
      inner += `<path d="M12 24 H30 L24 32 L30 40 H12 L18 32 Z M128 24 H110 L116 32 L110 40 H128 L122 32 Z" fill="url(#${gid}m)" opacity="0.85"/>`;
    } else if (r.motif === 'eagle') {
      // Spread wings + crown star
      inner += `<path d="M70 28 L18 14 L26 24 L14 27 L32 34 L22 39 L48 39 L70 46 L92 39 L118 39 L108 34 L126 27 L114 24 L122 14 Z" fill="url(#${gid}m)" stroke="${t.bg2}" stroke-width="0.9" stroke-linejoin="round"/>`;
      inner += `<path d="M70 12 L80 28 L70 48 L60 28 Z" fill="#f5d0fe" opacity="0.9"/>`;
      if (r.count === 2) {
        inner += `<path d="M36 47 C52 54, 88 54, 104 47" stroke="#fde68a" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
        inner += `<path d="${starPath(70, 12, 7.5, 3.2)}" fill="#fde68a"/>`;
      }
    } else if (r.motif === 'supreme') {
      // Winged shield + radiant globe core
      inner += `<path d="M70 28 L16 12 L28 25 L16 31 L36 37 L54 44 L70 50 L86 44 L104 37 L124 31 L112 25 L124 12 Z" fill="url(#${gid}m)" opacity="0.92"/>`;
      inner += `<circle cx="70" cy="32" r="14" fill="${t.bg2}" stroke="#ffe58f" stroke-width="2.5"/>`;
      inner += `<path d="${starPath(70, 32, 9.5, 4)}" fill="#ffe58f"/>`;
    } else if (r.motif === 'global') {
      // Radiant globe + golden wings + crest (Apex Sovereign)
      inner += `<path d="M70 30 L8 10 L22 24 L10 30 L28 36 L18 43 L48 44 L70 50 L92 44 L122 43 L112 36 L130 30 L118 24 L132 10 Z" fill="url(#${gid}m)" stroke="#4a2802" stroke-width="0.8"/>`;
      inner += `<circle cx="70" cy="32" r="16.5" fill="url(#${gid}g)" stroke="#fff9d6" stroke-width="2.2"/>`;
      inner += `<ellipse cx="70" cy="32" rx="8" ry="16" fill="none" stroke="#fff7c2" stroke-width="1.2" opacity="0.75"/>`;
      inner += `<path d="M54 32 H86 M57 24 H83 M57 40 H83" stroke="#fff7c2" stroke-width="1.2" opacity="0.7"/>`;
      inner += `<path d="${starPath(70, 11, 6.5, 2.8)}" fill="#fff9d6"/>`;
    }

    return `
      <svg viewBox="0 0 140 64" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${r.name}">
        <defs>
          <linearGradient id="${gid}bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${t.bg1}"/>
            <stop offset="100%" stop-color="${t.bg2}"/>
          </linearGradient>
          <linearGradient id="${gid}m" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${t.metal1}"/>
            <stop offset="100%" stop-color="${t.metal2}"/>
          </linearGradient>
          <radialGradient id="${gid}g" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="65%" stop-color="#0369a1"/>
            <stop offset="100%" stop-color="#082f49"/>
          </radialGradient>
        </defs>
        <path d="M12 6 H128 L136 32 L128 58 H12 L4 32 Z" fill="url(#${gid}bg)" stroke="${t.accent}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M15 10 H125 L131 32 L125 54 H15 L9 32 Z" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
        ${inner}
      </svg>
    `;
  }

  // Generates a bespoke Prestige Medallion SVG
  function renderPrestigeSVG(level) {
    const safe = Math.max(0, level);
    if (safe === 0) {
      return `
        <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="No Prestige">
          <polygon points="40,6 70,22 70,58 40,74 10,58 10,22" fill="#131924" stroke="rgba(255,255,255,0.18)" stroke-width="2.5" stroke-dasharray="5 4"/>
          <path d="${starPath(40, 40, 15, 6.5)}" fill="rgba(255,255,255,0.12)"/>
        </svg>
      `;
    }
    const p = PRESTIGE_PALETTES[(safe - 1) % PRESTIGE_PALETTES.length];
    const roman = toRoman(safe);
    const gid = `pm_${safe}_${Math.random().toString(36).slice(2, 6)}`;
    const outerPoints = [];
    const spikes = 12;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 35 : 27;
      const a = (Math.PI / spikes) * i - Math.PI / 2;
      outerPoints.push(`${(40 + Math.cos(a) * r).toFixed(1)},${(40 + Math.sin(a) * r).toFixed(1)}`);
    }
    return `
      <svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Prestige ${roman}">
        <defs>
          <linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${p.c1}"/>
            <stop offset="100%" stop-color="${p.c2}"/>
          </linearGradient>
        </defs>
        <polygon points="${outerPoints.join(' ')}" fill="url(#${gid})" stroke="${p.rim}" stroke-width="1.2" opacity="0.92"/>
        <circle cx="40" cy="40" r="24" fill="${p.core}" stroke="${p.c1}" stroke-width="2.6"/>
        <circle cx="40" cy="40" r="19" fill="none" stroke="${p.rim}" stroke-width="1" stroke-dasharray="2 2.5" opacity="0.7"/>
        <text x="40" y="45.5" text-anchor="middle" font-family="-apple-system,Segoe UI,sans-serif" font-weight="900" font-size="${roman.length >= 3 ? 13 : 16}" fill="${p.c1}" letter-spacing="0.06em">${roman}</text>
      </svg>
    `;
  }

  global.RANK_SYSTEM = {
    RANKS,
    TIERS,
    MAX_RANK,
    toRoman,
    getRankForXP,
    getPrestigeTitle,
    getPrestigeBonusPct,
    renderRankSVG,
    renderPrestigeSVG,
  };
})(window);
