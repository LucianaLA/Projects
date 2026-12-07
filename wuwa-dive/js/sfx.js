const SFX = (function () {
  let ctx = null;
  let enabled = localStorage.getItem('wuwa-krillion-muted') !== "1";
  const masterVol = 0.35;

  function getCtx() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { return null; }
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, opts) {
    if (!enabled) return;
    opts = opts || {};
    const c = getCtx(); if (!c) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = opts.type || "sine";
    osc.frequency.value = freq;
    const now = c.currentTime;
    const peak = opts.peak || masterVol;
    const attack = opts.attack || 0.01;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.1);
  }

  function arp(freqs, dur, delayMs, type, peak) {
    freqs.forEach((f, i) => {
      setTimeout(() => tone(f, dur, { type: type || "sine", peak: peak }), i * (delayMs || 60));
    });
  }

  return {
    init() { getCtx(); },
    isEnabled() { return enabled; },
    setEnabled(v) {
      enabled = v;
      localStorage.setItem("wuwa-krillion-muted", v ? "0" : "1");
    },
    button() { tone(880, 0.06, { type: "sine", peak: 0.12 }); },
    correct(tier) {
      const map = {
        murmur:    [220],
        ripple:    [330],
        echo:      [440, 554],
        deep_echo: [554, 660, 831],
        tacet:     [880, 1108, 1320, 1760]
      };
      const freqs = map[tier] || [440];
      arp(freqs, 0.45, 60, "sine", 0.14);
    },
    wrong() { tone(180, 0.18, { type: "square", peak: 0.08 }); },
    timeout() {
      if (!enabled) return;
      const c = getCtx(); if (!c) return;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, c.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, c.currentTime + 0.5);
      gain.gain.setValueAtTime(masterVol * 0.3, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.6);
    },
    next() { arp([660, 880], 0.08, 55, "triangle", 0.1); },
    tickLow() { tone(900, 0.04, { type: "triangle", peak: 0.06 }); },
    complete() { arp([523, 659, 784, 1047], 0.5, 110, "sine", 0.15); }
  };
})();
