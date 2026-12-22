// Zero-dependency Web Audio synthesizer for crisp tactile game feedback
(function (global) {
  let ctx = null;
  let enabled = true;

  function ensureCtx() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.08, delay = 0, freqEnd = null) {
    const ac = ensureCtx();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  global.SFX = {
    setEnabled(val) { enabled = !!val; },
    check() {
      tone(587.33, 0.09, 'triangle', 0.09, 0, 880);
      tone(1046.5, 0.14, 'sine', 0.06, 0.055);
    },
    uncheck() {
      tone(420, 0.09, 'sine', 0.05, 0, 290);
    },
    click() {
      tone(520, 0.035, 'triangle', 0.035, 0, 440);
    },
    penalty() {
      tone(220, 0.22, 'sawtooth', 0.05, 0, 145);
      tone(165, 0.28, 'triangle', 0.07, 0.09, 110);
    },
    rankUp() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => {
        tone(n, 0.28, 'triangle', 0.09, i * 0.085);
        tone(n * 2, 0.18, 'sine', 0.03, i * 0.085);
      });
    },
    derank() {
      tone(330, 0.24, 'triangle', 0.07, 0, 293.66);
      tone(261.63, 0.36, 'triangle', 0.07, 0.18, 196);
    },
    prestige() {
      const chord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
      chord.forEach((n, i) => {
        tone(n, 0.55, 'triangle', 0.075, i * 0.06);
        tone(n, 0.7, 'sine', 0.04, 0.38);
      });
    },
  };
})(window);
