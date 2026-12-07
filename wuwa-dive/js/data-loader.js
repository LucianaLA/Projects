const DataLoader = {
  cache: null,
  async load() {
    if (this.cache) return this.cache;
    const res = await fetch('data/prompts.json?v=' + Date.now());
    this.cache = await res.json();
    return this.cache;
  },
  todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },
  async getToday() {
    const all = await this.load();
    const key = this.todayKey();
    return all.find(p => p.id === key) || all[0];
  }
};
