const TIER_POINTS = {
  murmur: 10,
  ripple: 25,
  echo: 50,
  deep_echo: 75,
  tacet: 100
};

const TIER_LABELS = {
  murmur: 'Murmur',
  ripple: 'Ripple',
  echo: 'Echo',
  deep_echo: 'Deep Echo',
  tacet: 'Tacet'
};

const Scorer = (function () {
  function normalize(str) {
    return (str == null ? '' : String(str))
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/['\u2018\u2019`\u00b4]/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Optimal-string-alignment Damerau-Levenshtein.
  // A swapped adjacent pair ("verian" vs "verina") counts as 1 edit, not 2.
  function editDistance(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const d = [];
    for (let i = 0; i <= m; i++) {
      d.push(new Array(n + 1).fill(0));
      d[i][0] = i;
    }
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 &&
            a.charCodeAt(i - 1) === b.charCodeAt(j - 2) &&
            a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
          v = Math.min(v, d[i - 2][j - 2] + 1);
        }
        d[i][j] = v;
      }
    }
    return d[m][n];
  }

  function maxEdits(len) {
    if (len <= 3) return 0;
    if (len <= 6) return 1;
    if (len <= 12) return 2;
    return 3;
  }

  function termsOf(answer) {
    const list = [answer.term];
    if (Array.isArray(answer.aliases)) list.push.apply(list, answer.aliases);
    return list;
  }

  function checkAnswer(input, answers) {
    const norm = normalize(input);
    if (!norm) return null;

    // Pass 1: exact match against term or any alias.
    for (let i = 0; i < answers.length; i++) {
      const a = answers[i];
      const terms = termsOf(a);
      for (let k = 0; k < terms.length; k++) {
        if (normalize(terms[k]) === norm) {
          return {
            tier: a.tier,
            points: TIER_POINTS[a.tier] || 0,
            term: a.term,
            corrected: false
          };
        }
      }
    }

    // Pass 2: fuzzy. Short inputs never fuzzy-match.
    if (norm.length < 3) return null;
    let best = null;
    for (let i = 0; i < answers.length; i++) {
      const a = answers[i];
      const terms = termsOf(a);
      for (let k = 0; k < terms.length; k++) {
        const nt = normalize(terms[k]);
        if (!nt) continue;
        const dist = editDistance(norm, nt);
        const allowed = maxEdits(nt.length);
        if (dist > allowed) continue;
        if (!best || dist < best.dist) best = { dist: dist, answer: a };
      }
    }
    if (!best) return null;
    return {
      tier: best.answer.tier,
      points: TIER_POINTS[best.answer.tier] || 0,
      term: best.answer.term,
      corrected: true
    };
  }

  function tierLabel(tier) {
    return TIER_LABELS[tier] || tier;
  }

  return { normalize: normalize, checkAnswer: checkAnswer, tierLabel: tierLabel };
})();