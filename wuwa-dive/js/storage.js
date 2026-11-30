const Storage = {
  getStreak() { return parseInt(localStorage.getItem('wuwa-dive-streak') || '0', 10); },
  setStreak(n) { localStorage.setItem('wuwa-dive-streak', String(n)); },
  getLastPlayed() { return localStorage.getItem('wuwa-dive-last-played'); },
  setLastPlayed(d) { localStorage.setItem('wuwa-dive-last-played', d); },
  getBestDepth() { return parseInt(localStorage.getItem('wuwa-dive-best-depth') || '0', 10); },
  setBestDepth(n) { localStorage.setItem('wuwa-dive-best-depth', String(n)); }
};
