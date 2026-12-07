const state = {
  prompts: [],
  current: 0,
  score: 0,
  timer: null,
  timeLeft: 25,
  active: false,
  awaitingNext: false,
  pendingSuggestion: null,
  nextReadyAt: 0,
  answersLog: []
};

const els = {
  startScreen: document.getElementById("screen-start"),
  playScreen: document.getElementById("screen-play"),
  endScreen: document.getElementById("screen-end"),
  startBtn: document.getElementById("btn-start"),
  againBtn: document.getElementById("btn-again"),
  btnNext: document.getElementById("btn-next"),
  btnMute: document.getElementById("btn-mute"),
  promptText: document.getElementById("prompt-text"),
  answerInput: document.getElementById("answer-input"),
  answerLog: document.getElementById("answer-log"),
  promptCounter: document.getElementById("prompt-counter"),
  score: document.getElementById("score"),
  timer: document.getElementById("timer"),
  timerFill: document.getElementById("timer-fill"),
  suggestionBox: document.getElementById("suggestion-box"),
  suggestionTerm: document.getElementById("suggestion-term"),
  finalDepthBig: document.getElementById("final-depth-big"),
  finalStreak: document.getElementById("final-streak"),
  percentileNum: document.getElementById("percentile-num"),
  percentileFill: document.getElementById("percentile-fill"),
  percentileMarker: document.getElementById("percentile-marker"),
  depthMarker: document.getElementById("depth-marker"),
  answerBank: document.getElementById("answer-bank")
};

// ---- Rank-based tier rebalance ----
function rebalanceTiers(prompts) {
  const TIERS = ["murmur", "ripple", "echo", "deep_echo"];
  for (const p of prompts) {
    if (p.skip_rebalance) continue;
    const answers = p.answers;
    if (!answers || answers.length < 5) continue;

    const sorted = answers.slice().sort((a, b) => (b.share || 0) - (a.share || 0));

    let tacet = sorted.find(a => a.is_deepest === true);
    if (!tacet) tacet = sorted[sorted.length - 1];

    const others = sorted.filter(a => a !== tacet);
    const base = Math.floor(others.length / 4);
    const rem = others.length - base * 4;
    const counts = [base, base, base, base];
    for (let i = 0; i < rem; i++) counts[i]++;

    let idx = 0;
    for (let t = 0; t < 4; t++) {
      for (let i = 0; i < counts[t]; i++, idx++) {
        others[idx].tier = TIERS[t];
      }
    }
    if (tacet) tacet.tier = "tacet";
  }
}

function showScreen(name) {
  [els.startScreen, els.playScreen, els.endScreen].forEach(s => s.classList.remove("active"));
  if (name === "start") els.startScreen.classList.add("active");
  if (name === "play")  els.playScreen.classList.add("active");
  if (name === "end")   els.endScreen.classList.add("active");
}

async function startGame() {
  SFX.init();
  SFX.button();
  const data = await DataLoader.getToday();
  state.prompts = data.prompts;
  rebalanceTiers(state.prompts);
  state.current = 0;
  state.score = 0;
  state.answersLog = [];
  els.score.textContent = "0";
  showScreen("play");
  loadPrompt();
}

function loadPrompt() {
  const p = state.prompts[state.current];
  if (!p) return endGame();
  state.awaitingNext = false;
  clearSuggestion();
  els.answerLog.innerHTML = "";
  els.promptText.textContent = p.prompt;
  els.promptCounter.textContent = `Prompt ${state.current + 1} / ${state.prompts.length}`;
  els.answerInput.value = "";
  els.answerInput.disabled = false;
  els.btnNext.style.display = "none";
  els.answerInput.focus();
  startTimer();
}

function startTimer() {
  clearInterval(state.timer);
  state.timeLeft = 25;
  els.timer.textContent = "25s";
  els.timer.classList.remove("low");
  els.timerFill.style.transition = "none";
  els.timerFill.style.width = "100%";
  // force reflow so transition re-engages
  void els.timerFill.offsetWidth;
  els.timerFill.style.transition = "";
  state.active = true;
  state.timer = setInterval(() => {
    state.timeLeft--;
    els.timer.textContent = state.timeLeft + "s";
    els.timerFill.style.width = ((state.timeLeft / 25) * 100) + "%";
    if (state.timeLeft <= 5 && state.timeLeft > 0) {
      els.timer.classList.add("low");
      SFX.tickLow();
    }
    if (state.timeLeft <= 0) {
      clearInterval(state.timer);
      state.active = false;
      endPrompt(null, null);
    }
  }, 1000);
}

function submitAnswer() {
  if (!state.active || state.awaitingNext) return;
  if (state.pendingSuggestion) { acceptSuggestion(); return; }
  const input = els.answerInput.value.trim();
  if (!input) return;
  const p = state.prompts[state.current];
  const result = Scorer.checkAnswer(input, p.answers);

  if (result && result.corrected) { showSuggestion(result); return; }
  if (result) {
    state.score += result.points;
    els.score.textContent = String(state.score);
    els.score.classList.add("bump");
    setTimeout(() => els.score.classList.remove("bump"), 500);
    SFX.correct(result.tier);
    endPrompt(result, input);
  } else {
    SFX.wrong();
    const li = document.createElement("li");
    li.className = "miss";
    li.textContent = "x " + input;
    els.answerLog.appendChild(li);
    els.answerInput.value = "";
    els.answerInput.focus();
  }
}

function showSuggestion(result) {
  state.pendingSuggestion = result;
  els.suggestionTerm.textContent = result.term;
  els.suggestionBox.classList.add("visible");
  els.answerInput.focus();
}

function acceptSuggestion() {
  if (!state.pendingSuggestion) return;
  const term = state.pendingSuggestion.term;
  clearSuggestion();
  els.answerInput.value = term;
  els.answerInput.focus();
}

function clearSuggestion() {
  state.pendingSuggestion = null;
  els.suggestionBox.classList.remove("visible");
  els.suggestionTerm.textContent = "";
}

function endPrompt(result, rawInput) {
  state.awaitingNext = true;
  state.nextReadyAt = Date.now() + 300;
  clearSuggestion();
  clearInterval(state.timer);
  state.active = false;
  els.answerInput.disabled = true;

  state.answersLog.push({
    promptIndex: state.current,
    tier: result ? result.tier : null,
    points: result ? result.points : 0,
    term: result ? result.term : null,
    rawInput: rawInput
  });

  const li = document.createElement("li");
  if (result) {
    li.className = "hit tier-" + result.tier;
    li.textContent = "+ " + result.term + " (" + Scorer.tierLabel(result.tier) + ", +" + result.points + " pts)" + (result.corrected ? " (auto-corrected)" : "");
  } else {
    li.className = "miss";
    li.textContent = "x time's up — 0 pts";
    SFX.timeout();
  }
  els.answerLog.appendChild(li);

  els.btnNext.style.display = "inline-block";
  setTimeout(() => { if (state.awaitingNext) els.btnNext.focus(); }, 150);
}

function nextPrompt() {
  if (!state.awaitingNext) return;
  SFX.next();
  state.current++;
  if (state.current >= state.prompts.length) return endGame();
  loadPrompt();
}

// ---- Percentile + depth marker ----
function computePercentile() {
  let totalShare = 0, beatenShare = 0;
  for (const entry of state.answersLog) {
    const prompt = state.prompts[entry.promptIndex];
    if (!prompt || !entry.tier) continue;
    const answers = prompt.answers;
    const promptTotal = answers.reduce((s, a) => s + (a.share || 0), 0);
    if (promptTotal <= 0) continue;
    const playerIdx = TIER_ORDER.indexOf(entry.tier);
    let beaten = 0;
    for (const a of answers) {
      const aIdx = TIER_ORDER.indexOf(a.tier);
      const share = a.share || 0;
      if (aIdx < playerIdx) beaten += share;
      else if (aIdx === playerIdx) beaten += share * 0.5;
    }
    totalShare += promptTotal;
    beatenShare += beaten;
  }
  return totalShare > 0 ? Math.round((beatenShare / totalShare) * 100) : 0;
}

function renderDepthMarker() {
  const maxScore = state.prompts.length * 100;
  const pct = maxScore > 0 ? Math.min(100, (state.score / maxScore) * 100) : 0;
  els.depthMarker.style.left = pct + "%";
}

function renderPercentileBar() {
  const pct = computePercentile();
  els.percentileNum.textContent = String(pct);
  requestAnimationFrame(() => {
    els.percentileFill.style.width = pct + "%";
    els.percentileMarker.style.left = pct + "%";
  });
}

// ---- Answer bank ----
function renderAnswerBank() {
  els.answerBank.innerHTML = "";
  state.answersLog.forEach((entry, i) => {
    const prompt = state.prompts[entry.promptIndex];
    const card = document.createElement("div");
    card.className = "prompt-card" + (entry.tier ? " tier-" + entry.tier : " tier-none");
    card.style.animationDelay = (i * 60) + "ms";

    const header = document.createElement("div");
    header.className = "prompt-header";

    const question = document.createElement("div");
    question.className = "prompt-question";
    question.textContent = prompt.prompt;

    const yourAnswer = document.createElement("div");
    yourAnswer.className = "prompt-your-answer";
    if (entry.term) {
      yourAnswer.innerHTML = "You said <strong>" + entry.term + "</strong>" +
        " <span class=\"badge\">" + Scorer.tierLabel(entry.tier) + "</span>" +
        " <span class=\"pts\">+" + entry.points + "</span>";
    } else {
      yourAnswer.innerHTML = "<em>Timed out</em> <span class=\"pts\">+0</span>";
    }

    header.appendChild(question);
    header.appendChild(yourAnswer);
    card.appendChild(header);

    const expandBtn = document.createElement("button");
    expandBtn.className = "expand-btn";
    expandBtn.textContent = "Show all answers";
    card.appendChild(expandBtn);

    const details = document.createElement("div");
    details.className = "prompt-details";
    details.hidden = true;

    const search = document.createElement("input");
    search.type = "search";
    search.className = "answer-search";
    search.placeholder = "Search answers...";
    details.appendChild(search);

    const list = document.createElement("ul");
    list.className = "all-answers";

    const sorted = prompt.answers.slice().sort((a, b) => {
      const ai = TIER_ORDER.indexOf(a.tier);
      const bi = TIER_ORDER.indexOf(b.tier);
      if (ai !== bi) return ai - bi;
      return (b.share || 0) - (a.share || 0);
    });

    const totalShare = prompt.answers.reduce((s, a) => s + (a.share || 0), 0);

    for (const a of sorted) {
      const li = document.createElement("li");
      li.className = "ans tier-" + a.tier;
      const sharePct = totalShare > 0 ? ((a.share || 0) / totalShare) * 100 : 0;
      const searchable = [a.term].concat(a.aliases || []).join(" ").toLowerCase();
      li.dataset.term = searchable;
      const isYou = entry.term && a.term === entry.term;
      if (isYou) li.classList.add("is-you");
      li.innerHTML =
        "<span class=\"ans-term\">" + a.term + "</span>" +
        "<span class=\"ans-tier-badge tier-" + a.tier + "\">" + Scorer.tierLabel(a.tier) + "</span>" +
        "<span class=\"ans-share\">" + sharePct.toFixed(1) + "%</span>" +
        (isYou ? "<span class=\"you-tag\">you</span>" : "");
      list.appendChild(li);
    }

    details.appendChild(list);
    card.appendChild(details);

    expandBtn.addEventListener("click", () => {
      SFX.button();
      details.hidden = !details.hidden;
      expandBtn.textContent = details.hidden ? "Show all answers" : "Hide answers";
      if (!details.hidden) search.focus();
    });

    search.addEventListener("input", (e) => {
      const q = e.target.value.toLowerCase();
      list.querySelectorAll("li").forEach(li => {
        li.style.display = (!q || li.dataset.term.includes(q)) ? "" : "none";
      });
    });

    els.answerBank.appendChild(card);
  });
}

function endGame() {
  clearInterval(state.timer);
  state.active = false;
  state.awaitingNext = false;
  clearSuggestion();

  els.finalDepthBig.textContent = String(state.score);
  renderDepthMarker();
  renderPercentileBar();
  renderAnswerBank();
  SFX.complete();

  const today = DataLoader.todayKey();
  const last = Storage.getLastPlayed();
  let streak = Storage.getStreak();

  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yKey = y.getFullYear() + "-" + String(y.getMonth() + 1).padStart(2, "0") + "-" + String(y.getDate()).padStart(2, "0");

  if (last === today) {
    // already played today
  } else if (last === yKey) {
    streak += 1;
    Storage.setStreak(streak);
    Storage.setLastPlayed(today);
  } else {
    streak = 1;
    Storage.setStreak(streak);
    Storage.setLastPlayed(today);
  }

  if (state.score > Storage.getBestDepth()) Storage.setBestDepth(state.score);
  els.finalStreak.textContent = "Streak: " + streak + " day" + (streak === 1 ? "" : "s");
  showScreen("end");
}

// ---- Mute toggle ----
function syncMuteButton() {
  els.btnMute.textContent = SFX.isEnabled() ? "\uD83D\uDD0A" : "\uD83D\uDD07";
}
els.btnMute.addEventListener("click", () => {
  SFX.setEnabled(!SFX.isEnabled());
  syncMuteButton();
  if (SFX.isEnabled()) SFX.button();
});
syncMuteButton();

// ---- Listeners ----
els.startBtn.addEventListener("click", startGame);
els.againBtn.addEventListener("click", () => { SFX.button(); startGame(); });
els.btnNext.addEventListener("click", nextPrompt);

els.answerInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); submitAnswer(); }
  else if (e.key === "Escape" && state.pendingSuggestion) clearSuggestion();
});

els.answerInput.addEventListener("input", () => {
  if (state.pendingSuggestion) clearSuggestion();
});

els.suggestionBox.addEventListener("click", () => {
  if (state.pendingSuggestion) acceptSuggestion();
});

els.btnNext.addEventListener("keydown", (e) => {
  if (e.key === "Enter") e.preventDefault();
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  if (!state.awaitingNext || state.active) return;
  if (Date.now() < state.nextReadyAt) return;
  e.preventDefault();
  nextPrompt();
});

showScreen("start");
