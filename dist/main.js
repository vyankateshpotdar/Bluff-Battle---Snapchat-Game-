const $ = (selector) => document.querySelector(selector);
const cups = [...document.querySelectorAll('.cup')];
const roundPips = [...document.querySelectorAll('.round-pip')];
const screens = { home: $('#home-screen'), play: $('#play-screen'), results: $('#results-screen') };
const SAVE_KEY = 'bluff-battle-save-v1';

const state = {
  screen: 'home',
  mode: 'daily',
  round: 0,
  score: 0,
  streak: 0,
  bestStreak: 0,
  found: 0,
  lives: 3,
  roundScores: [],
  dailyBest: 0,
  run: null,
  token: 0,
  audio: null,
  soundOn: true,
  musicOn: true,
  musicTimer: null,
  musicNextNote: 0,
  musicStep: 0,
  musicGain: null,
  sfxGain: null,
  snapReady: false,
  leaderboardReady: false,
  storageReady: false,
  storageDisk: false,
  save: { version: 1, dailyBest: 0, bestStreak: 0, date: '' },
  saveQueue: Promise.resolve(),
  pageHiddenAt: 0,
};

const utcDay = () => new Date().toISOString().slice(0, 10);
const dayNumber = (date) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86400000);
const padScore = (score) => String(Math.max(0, Math.floor(score))).padStart(3, '0');
const setVisible = (el, visible) => el.classList.toggle('is-hidden', !visible);

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function showScreen(name) {
  state.screen = name;
  Object.entries(screens).forEach(([key, screen]) => setVisible(screen, key === name));
  $('#game-shell').dataset.screen = name;
}

function ensureAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  try {
    if (!state.audio) {
      state.audio = new AudioContextClass();
      state.musicGain = state.audio.createGain();
      state.musicGain.gain.value = 0.027;
      state.musicGain.connect(state.audio.destination);
      state.sfxGain = state.audio.createGain();
      state.sfxGain.gain.value = 0.7;
      state.sfxGain.connect(state.audio.destination);
    }
    if (state.audio.state === 'suspended') state.audio.resume();
    return state.audio;
  } catch { return null; }
}

function scheduleNote(frequency, start, duration, options = {}) {
  const audio = state.audio;
  if (!audio) return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = options.type || 'triangle';
  oscillator.frequency.setValueAtTime(frequency, start);
  if (options.slideTo) oscillator.frequency.exponentialRampToValueAtTime(options.slideTo, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(options.volume || 0.065, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(options.bus || state.sfxGain || audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.015);
}

const effects = {
  tap: [[587, 0, 0.07]],
  peek: [[659, 0, 0.12], [880, 0.11, 0.16]],
  shuffle: [[420, 0, 0.045], [330, 0.055, 0.045], [494, 0.11, 0.05]],
  correct: [[659, 0, 0.1], [784, 0.09, 0.12], [988, 0.19, 0.2]],
  wrong: [[330, 0, 0.13], [247, 0.1, 0.22]],
  finish: [[523, 0, 0.13], [659, 0.12, 0.13], [784, 0.24, 0.13], [1047, 0.36, 0.28]],
};

function playTone(kind = 'tap') {
  if (!state.soundOn || !ensureAudio()) return;
  const notes = effects[kind] || effects.tap;
  const start = state.audio.currentTime + 0.015;
  notes.forEach(([frequency, offset, duration]) => scheduleNote(frequency, start + offset, duration, { volume: kind === 'shuffle' ? 0.035 : 0.065 }));
}

const musicPattern = [523, 0, 659, 784, 0, 659, 880, 784, 587, 0, 698, 880, 0, 784, 698, 587];
function scheduleMusic() {
  if (!state.audio || !state.musicOn || document.hidden) return;
  const audio = state.audio;
  const stepDuration = 60 / 116 / 2;
  while (state.musicNextNote < audio.currentTime + 0.19) {
    const index = state.musicStep % musicPattern.length;
    const note = musicPattern[index];
    if (note) scheduleNote(note, state.musicNextNote, 0.15, { bus: state.musicGain, volume: 0.75, type: 'square' });
    if (index % 4 === 0) scheduleNote(130.81, state.musicNextNote, 0.19, { bus: state.musicGain, volume: 0.38, type: 'triangle', slideTo: 65.4 });
    if (index % 2 === 1) scheduleNote(1568, state.musicNextNote, 0.035, { bus: state.musicGain, volume: 0.1, type: 'sine' });
    state.musicStep += 1;
    state.musicNextNote += stepDuration;
  }
}

function startMusic() {
  if (!state.musicOn || document.hidden || !ensureAudio() || state.musicTimer) return;
  state.musicStep = 0;
  state.musicNextNote = state.audio.currentTime + 0.06;
  scheduleMusic();
  state.musicTimer = window.setInterval(scheduleMusic, 80);
}

function stopMusic() {
  if (state.musicTimer) window.clearInterval(state.musicTimer);
  state.musicTimer = null;
}

function announce(message) {
  $('#table-instruction').textContent = message;
}

function renderProgress() {
  $('#score-value').textContent = padScore(state.score);
  $('#round-status').textContent = `ROUND ${Math.min(state.round + 1, 5)} OF 5`;
  roundPips.forEach((pip, index) => {
    pip.classList.toggle('is-current', index === state.round && state.screen === 'play');
    pip.classList.toggle('is-done', index < state.round);
  });
  $('#streak-label').textContent = state.streak ? `${state.streak} IN A ROW` : 'START A STREAK';
  $('#round-points').textContent = `+${state.roundScores[state.round] || 0} THIS ROUND`;
  document.querySelectorAll('.life-dot').forEach((dot, index) => {
    dot.classList.toggle('is-spent', index >= state.lives);
  });
  $('#lives-display').setAttribute('aria-label', `${state.lives} chances remaining`);
}

function resetCups() {
  const step = Math.min(110, Math.max(90, window.innerWidth * 0.25));
  cups.forEach((cup, index) => {
    cup.disabled = true;
    cup.style.setProperty('--position', index);
    cup.style.setProperty('--step', `${step}px`);
    cup.style.setProperty('--offset', `${(index - 1) * step}px`);
    cup.classList.remove('is-target', 'is-lifted', 'is-correct', 'is-wrong');
  });
  const stamp = $('#feedback-stamp');
  stamp.classList.add('is-hidden');
  stamp.classList.remove('is-good', 'is-bad');
  stamp.textContent = '';
}

function wait(ms, token) {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(token === state.token && !document.hidden), ms);
  });
}

async function prepareRound() {
  if (!state.run || state.screen !== 'play') return;
  state.token += 1;
  const token = state.token;
  const random = seededRandom((state.run.baseSeed + state.round * 0x9E3779B9) >>> 0);
  state.run.random = random;
  state.run.phase = 'watch';
  resetCups();
  const target = Math.floor(random() * cups.length);
  state.run.target = target;
  cups[target].classList.add('is-target', 'is-lifted');
  announce('Watch the ball!');
  $('#play-hint').textContent = 'Remember where the gold ball goes.';
  playTone('peek');
  if (!await wait(1050, token)) return;
  cups[target].classList.remove('is-lifted');
  announce('Track it through the shuffle…');
  if (!await wait(280, token)) return;

  const positions = cups.map((_, index) => index);
  const shuffleCount = 3 + state.round;
  const shuffleDelay = Math.max(190, 370 - state.round * 35);
  for (let step = 0; step < shuffleCount; step += 1) {
    let a = Math.floor(random() * positions.length);
    let b = Math.floor(random() * positions.length);
    while (a === b) b = Math.floor(random() * positions.length);
    const oldA = positions[a];
    positions[a] = positions[b];
    positions[b] = oldA;
    cups.forEach((cup, index) => {
      cup.style.setProperty('--position', positions[index]);
      cup.style.setProperty('--offset', `${(positions[index] - 1) * Number.parseFloat(cup.style.getPropertyValue('--step'))}px`);
    });
    playTone('shuffle');
    if (!await wait(shuffleDelay, token)) return;
  }
  state.run.ballAt = positions.indexOf(target);
  state.run.phase = 'pick';
  state.run.pickStartedAt = performance.now();
  cups.forEach((cup) => { cup.disabled = false; });
  announce('Find the ball!');
  $('#play-hint').textContent = 'Tap the cup hiding the gold ball.';
}

function startMatch(mode) {
  if (state.musicOn) startMusic();
  state.mode = mode;
  state.round = 0;
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.found = 0;
  state.lives = 3;
  state.roundScores = [];
  const date = utcDay();
  const dailySeed = dayNumber(date) ^ 0x4B1D;
  const seed = mode === 'daily' ? dailySeed : ((Date.now() ^ 0x7A3C) >>> 0);
  state.run = { date, baseSeed: seed, random: seededRandom(seed), phase: 'watch' };
  $('#mode-label').textContent = mode === 'daily' ? 'DAILY CHALLENGE' : 'PRACTICE TABLE';
  $('#play-title').textContent = mode === 'daily' ? 'Keep your eyes on it.' : 'Find the gold ball.';
  $('#day-label').textContent = mode === 'daily' ? `DAILY · ${date}` : 'PRACTICE TABLE';
  $('#day-code').textContent = `DAY ${String(dayNumber(date) % 1000).padStart(3, '0')}`;
  renderProgress();
  showScreen('play');
  prepareRound();
}

async function chooseCup(cup) {
  if (!state.run || state.run.phase !== 'pick' || cup.disabled) return;
  state.run.phase = 'reveal';
  cups.forEach((item) => { item.disabled = true; });
  const selectedPosition = Number(cup.style.getPropertyValue('--position'));
  const correct = selectedPosition === state.run.ballAt;
  const elapsed = Math.max(0, performance.now() - state.run.pickStartedAt);
  const speedBonus = correct ? Math.max(0, 120 - Math.floor(elapsed / 90)) : 0;
  let points = 0;

  if (correct) {
    state.streak += 1;
    state.found += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    points = 100 + speedBonus + Math.min(80, (state.streak - 1) * 20);
    state.score += points;
    cup.classList.add('is-correct');
    playTone('correct');
    $('#feedback-stamp').textContent = `NICE EYES +${points}`;
    $('#feedback-stamp').classList.add('is-good');
  } else {
    state.streak = 0;
    state.lives = Math.max(0, state.lives - 1);
    cup.classList.add('is-wrong');
    playTone('wrong');
    $('#feedback-stamp').textContent = 'FOOLED YOU';
    $('#feedback-stamp').classList.add('is-bad');
  }
  cups[state.run.ballAt].classList.add('is-target', 'is-lifted');
  const stamp = $('#feedback-stamp');
  stamp.classList.remove('is-hidden');
  state.roundScores[state.round] = points;
  $('#round-points').textContent = `+${points} THIS ROUND`;
  $('#play-hint').textContent = correct ? `Base 100 · speed +${speedBonus} · streak +${Math.min(80, (state.streak - 1) * 20)}` : 'The ball slipped away. Reset your focus.';
  renderProgress();
  if (!await wait(1050, state.token)) return;
  state.round += 1;
  if (state.round >= 5 || state.lives <= 0) {
    finishMatch();
    return;
  }
  announce('Next round. Ready?');
  renderProgress();
  await wait(260, state.token);
  prepareRound();
}

function saveDailyResult() {
  if (state.mode !== 'daily') return;
  const today = state.run.date;
  if (state.score > state.save.dailyBest || state.save.date !== today) {
    state.save.dailyBest = state.save.date === today ? Math.max(state.save.dailyBest, state.score) : state.score;
    state.save.date = today;
  }
  state.save.bestStreak = Math.max(state.save.bestStreak, state.bestStreak);
  $('#home-best').textContent = padScore(state.save.dailyBest);
  persistSave();
}

function persistSave() {
  if (!state.storageReady || !state.storageDisk || !window.snapchat || !window.snapchat.isSupported('storage')) return;
  const value = { version: 1, dailyBest: state.save.dailyBest, bestStreak: state.save.bestStreak, date: state.save.date };
  state.saveQueue = state.saveQueue.then(() => window.snapchat.storage.set(SAVE_KEY, value)).catch(() => {
    state.storageDisk = false;
    $('#save-note').textContent = 'Best score is saved for this session.';
  });
}

function finishMatch() {
  state.token += 1;
  state.run.phase = 'done';
  stopMusic();
  playTone('finish');
  saveDailyResult();
  $('#result-kicker').textContent = state.mode === 'daily' ? 'DAILY CHALLENGE COMPLETE' : 'PRACTICE MATCH COMPLETE';
  $('#result-date').textContent = state.mode === 'daily' ? `TODAY’S SHUFFLE · ${state.run.date}` : 'PRACTICE TABLE';
  $('#results-title').innerHTML = state.found >= 4 ? 'You saw through<br>the shuffle.' : 'The cups won<br>this round.';
  $('#result-subtitle').textContent = state.mode === 'daily'
    ? (state.leaderboardReady ? 'Sending your score…' : 'Your daily score is ready.')
    : 'Warm-up complete. Take on today’s shared shuffle.';
  $('#final-score').textContent = padScore(state.score);
  $('#final-streak').textContent = `${state.bestStreak}×`;
  $('#final-found').textContent = `${state.found} / 5`;
  $('#final-lives').textContent = String(state.lives);
  $('#final-best').textContent = padScore(state.save.dailyBest);
  $('#result-rounds').innerHTML = state.roundScores.map((score, index) => `<div class="round-card"><span>ROUND ${index + 1}</span><strong>${score ? `+${score}` : '0'}</strong></div>`).join('');
  $('#share-note').textContent = state.mode === 'daily' ? `Today’s best: ${padScore(state.save.dailyBest)} · same shuffle for everyone.` : 'Practice scores don’t count toward the daily board.';
  setVisible($('#show-leaderboard'), state.mode === 'daily' && state.leaderboardReady);
  $('#show-leaderboard').querySelector('span').textContent = 'View leaderboard';
  showScreen('results');
  if (state.mode === 'daily' && state.leaderboardReady) {
    window.snapchat.leaderboards.submitScore({ score: state.score }).then(() => {
      $('#result-subtitle').textContent = 'Your score is on the board.';
      $('#share-note').textContent = 'Your score was submitted. Tap above to view the board.';
    }).catch(() => {
      $('#share-note').textContent = 'Could not send your score right now. Your game is still saved.';
    });
  }
}

async function showLeaderboard() {
  if (!state.leaderboardReady) return;
  try {
    await window.snapchat.leaderboards.show();
  } catch {
    $('#share-note').textContent = 'The leaderboard is unavailable right now. Try again in a moment.';
  }
}

async function loadSnapchatFeatures() {
  if (!window.snapchat) return;
  try {
    const snapchat = window.snapchat;
    await snapchat.init();
    state.snapReady = true;
    state.leaderboardReady = !snapchat.isStub && snapchat.isSupported('leaderboards');
    if (state.leaderboardReady) $('#save-note').textContent = 'One shared shuffle. Compare scores with friends.';

    if (!snapchat.isStub && snapchat.isSupported('storage')) {
      try {
        const info = await snapchat.storage.getInfo();
        const result = await snapchat.storage.get(SAVE_KEY);
        if (result.found && result.value && result.value.version === 1) {
          const today = utcDay();
          const local = state.save;
          const remote = result.value;
          const localIsToday = local.date === today;
          const remoteIsToday = remote.date === today;
          state.save = {
            version: 1,
            dailyBest: Math.max(localIsToday ? local.dailyBest : 0, remoteIsToday ? remote.dailyBest : 0),
            bestStreak: Math.max(local.bestStreak, remote.bestStreak || 0),
            date: today,
          };
        }
        state.storageDisk = info.persistenceMode === 'disk';
        state.storageReady = true;
        state.dailyBest = state.save.dailyBest;
        $('#home-best').textContent = padScore(state.save.dailyBest);
        if (state.storageDisk) $('#save-note').textContent = `Today’s best: ${padScore(state.save.dailyBest)} · one shared shuffle for everyone.`;
      } catch {
        state.storageReady = false;
        state.storageDisk = false;
      }
    }
  } catch { /* Snapchat features are optional; all game modes remain playable. */ }
}

$('#daily-start').addEventListener('click', () => { playTone(); startMatch('daily'); });
$('#practice-start').addEventListener('click', () => { playTone(); startMatch('practice'); });
$('#replay-run').addEventListener('click', () => {
  const replayMode = state.mode;
  playTone();
  startMatch(replayMode);
});
$('#show-leaderboard').addEventListener('click', showLeaderboard);
cups.forEach((cup) => cup.addEventListener('click', () => chooseCup(cup)));

$('#music-toggle').addEventListener('click', (event) => {
  state.musicOn = !state.musicOn;
  event.currentTarget.setAttribute('aria-pressed', String(state.musicOn));
  event.currentTarget.setAttribute('aria-label', state.musicOn ? 'Turn music off' : 'Turn music on');
  event.currentTarget.innerHTML = state.musicOn ? '<span aria-hidden="true">♫</span>' : '<span aria-hidden="true">×</span>';
  if (state.musicOn) startMusic();
  else stopMusic();
});

$('#sound-toggle').addEventListener('click', (event) => {
  state.soundOn = !state.soundOn;
  event.currentTarget.setAttribute('aria-pressed', String(state.soundOn));
  event.currentTarget.setAttribute('aria-label', state.soundOn ? 'Turn sound effects off' : 'Turn sound effects on');
  event.currentTarget.innerHTML = state.soundOn ? '<span aria-hidden="true">✳</span>' : '<span aria-hidden="true">×</span>';
  if (state.soundOn) playTone();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    state.pageHiddenAt = performance.now();
    stopMusic();
    if (state.run && state.screen === 'play' && state.run.phase !== 'done') {
      state.token += 1;
      state.run.phase = state.run.phase === 'reveal' ? 'advance' : 'paused';
    }
    if (state.audio && state.audio.state === 'running') state.audio.suspend();
    return;
  }
  state.pageHiddenAt = 0;
  if (state.soundOn && state.audio && state.audio.state === 'suspended') state.audio.resume();
  if (state.musicOn) startMusic();
  if (state.screen === 'play' && state.run && state.run.phase === 'paused') prepareRound();
  if (state.screen === 'play' && state.run && state.run.phase === 'advance') {
    state.round += 1;
    if (state.round >= 5 || state.lives <= 0) finishMatch();
    else { renderProgress(); prepareRound(); }
  }
});

const today = utcDay();
$('#day-label').textContent = `DAILY · ${today}`;
$('#day-code').textContent = `DAY ${String(dayNumber(today) % 1000).padStart(3, '0')}`;
$('#home-best').textContent = padScore(state.save.dailyBest);
loadSnapchatFeatures();
