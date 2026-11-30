const state = {
  prompts: [],
  current: 0,
  score: 0,
  timer: null,
  timeLeft: 25,
  active: false,
  awaitingNext: false,
  pendingSuggestion: null,
  nextReadyAt: 0
};

const els = {
  startScreen: document.getElementById('screen-start'),
  playScreen: document.getElementById('screen-play'),
  endScreen: document.getElementById('screen-end'),
  startBtn: document.getElementById('btn-start'),
  againBtn: document.getElementById('btn-again'),
  btnNext: document.getElementById('btn-next'),
  promptText: document.getElementById('prompt-text'),
  answerInput: document.getElementById('answer-input'),
  answerLog: document.getElementById('answer-log'),
  promptCounter: document.getElementById('prompt-counter'),
  score: document.getElementById('score'),
  timer: document.getElementById('timer'),
  suggestionBox: document.getElementById('suggestion-box'),
  suggestionTerm: document.getElementById('suggestion-term'),
  finalScore: document.getElementById('final-score'),
  finalDepth: document.getElementById('final-depth'),
  finalStreak: document.getElementById('final-streak')
};

function showScreen(name) {
  [els.startScreen, els.playScreen, els.endScreen].forEach(s => s.classList.remove('active'));
  if (name === 'start') els.startScreen.classList.add('active');
  if (name === 'play') els.playScreen.classList.add('active');
  if (name === 'end') els.endScreen.classList.add('active');
}

async function startGame() {
  const data = await DataLoader.getToday();
  state.prompts = data.prompts;
  state.current = 0;
  state.score = 0;
  els.score.textContent = 'Score: 0';
  showScreen('play');
  loadPrompt();
}

function loadPrompt() {
  const p = state.prompts[state.current];
  if (!p) return endGame();
  state.awaitingNext = false;
  clearSuggestion();
  els.answerLog.innerHTML = '';
  els.promptText.textContent = p.prompt;
  els.promptCounter.textContent = `Prompt ${state.current + 1} / ${state.prompts.length}`;
  els.answerInput.value = '';
  els.answerInput.disabled = false;
  els.btnNext.style.display = 'none';
  els.answerInput.focus();
  startTimer();
}

function startTimer() {
  clearInterval(state.timer);
  state.timeLeft = 25;
  els.timer.textContent = '25s';
  els.timer.classList.remove('low');
  state.active = true;
  state.timer = setInterval(() => {
    state.timeLeft--;
    els.timer.textContent = state.timeLeft + 's';
    if (state.timeLeft <= 5) els.timer.classList.add('low');
    if (state.timeLeft <= 0) {
      clearInterval(state.timer);
      state.active = false;
      endPrompt(null, null);
    }
  }, 1000);
}

function submitAnswer() {
  if (!state.active || state.awaitingNext) return;

  // If a suggestion is pending, this Enter confirms it instead of submitting.
  if (state.pendingSuggestion) {
    acceptSuggestion();
    return;
  }

  const input = els.answerInput.value.trim();
  if (!input) return;
  const p = state.prompts[state.current];
  const result = Scorer.checkAnswer(input, p.answers);

  if (result && result.corrected) {
    // Fuzzy match: ask the user to confirm before submitting.
    showSuggestion(result);
    return;
  }

  if (result) {
    // Exact match: submit normally.
    state.score += result.points;
    els.score.textContent = 'Score: ' + state.score;
    endPrompt(result, input);
  } else {
    // No match: log it and let them keep trying.
    const li = document.createElement('li');
    li.className = 'miss';
    li.textContent = 'x ' + input;
    els.answerLog.appendChild(li);
    els.answerInput.value = '';
    els.answerInput.focus();
  }
}

function showSuggestion(result) {
  state.pendingSuggestion = result;
  els.suggestionTerm.textContent = result.term;
  els.suggestionBox.classList.add('visible');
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
  els.suggestionBox.classList.remove('visible');
  els.suggestionTerm.textContent = '';
}

function endPrompt(result, rawInput) {
  state.awaitingNext = true;
  state.nextReadyAt = Date.now() + 300;
  clearSuggestion();
  clearInterval(state.timer);
  state.active = false;
  els.answerInput.disabled = true;

  const li = document.createElement('li');
  if (result) {
    li.className = 'hit';
    li.textContent = '+ ' + result.term + ' (' + Scorer.tierLabel(result.tier) + ', +' + result.points + ' pts)' + (result.corrected ? ' (auto-corrected)' : '');
  } else {
    li.className = 'miss';
    li.textContent = "x time's up — 0 pts";
  }
  els.answerLog.appendChild(li);

  els.btnNext.style.display = 'inline-block';
  setTimeout(() => {
    if (state.awaitingNext) els.btnNext.focus();
  }, 150);
}

function nextPrompt() {
  if (!state.awaitingNext) return;
  state.current++;
  if (state.current >= state.prompts.length) return endGame();
  loadPrompt();
}

function endGame() {
  clearInterval(state.timer);
  state.active = false;
  state.awaitingNext = false;
  clearSuggestion();
  const depth = state.score * 10;
  els.finalScore.textContent = 'Score: ' + state.score;
  els.finalDepth.textContent = 'Depth: ' + depth + 'm';

  const today = DataLoader.todayKey();
  const last = Storage.getLastPlayed();
  let streak = Storage.getStreak();

  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yKey = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');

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

  if (depth > Storage.getBestDepth()) Storage.setBestDepth(depth);
  els.finalStreak.textContent = 'Streak: ' + streak + ' day' + (streak === 1 ? '' : 's');
  showScreen('end');
}

els.startBtn.addEventListener('click', startGame);
els.againBtn.addEventListener('click', startGame);
els.btnNext.addEventListener('click', nextPrompt);

els.answerInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitAnswer();
  } else if (e.key === 'Escape' && state.pendingSuggestion) {
    clearSuggestion();
  }
});

// Any real keystroke in the input dismisses the suggestion, so the player
// can go back to editing their answer instead of accepting the correction.
els.answerInput.addEventListener('input', () => {
  if (state.pendingSuggestion) clearSuggestion();
});

els.suggestionBox.addEventListener('click', () => {
  if (state.pendingSuggestion) acceptSuggestion();
});

// Enter also advances once the current prompt has ended.
// The 300ms guard in endPrompt stops the Enter that submitted the answer
// from leaking into this handler and skipping the confirmation.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  if (!state.awaitingNext || state.active) return;
  if (Date.now() < state.nextReadyAt) return;
  e.preventDefault();
  nextPrompt();
});


// Belt and braces: ignore Enter on the Next button for the first moments
// after it appears, so a stray keypress can't skip the confirmation.
els.btnNext.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') e.preventDefault();
});

showScreen('start');
