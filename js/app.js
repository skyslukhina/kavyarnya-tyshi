/* ==========================================================================
   app.js — Главный контроллер интерфейса:
   - Выбор сцен, сохранение своих YouTube-ссылок и ⭐ Избранного в localStorage
   - Управление таймером, слайдером, кнопками −/+ и вводом цифр
   - ТВ-вид (Fullscreen) + Авто ТВ-вид через 4 сек бездействия
   - Виниловый плеер и микшер громкости
   ========================================================================== */

const STORAGE_KEYS = {
  prefs: 'kofeynya_prefs_v1',
  customScenes: 'kofeynya_custom_scenes_v1',
  favorites: 'kofeynya_favorites_v1',
};

// Безопасное чтение/запись JSON в localStorage
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Игнорируем, если хранилище переполнено
  }
}

// ================= СОСТОЯНИЕ ПРИЛОЖЕНИЯ =================
const savedPrefs = loadJSON(STORAGE_KEYS.prefs, {});

const state = {
  mode: savedPrefs.mode === 'challenge' ? 'challenge' : 'atmosphere',
  sceneId: savedPrefs.sceneId || 'fireplace',
  useYoutube: typeof savedPrefs.useYoutube === 'boolean' ? savedPrefs.useYoutube : true,
  autoTv: typeof savedPrefs.autoTv === 'boolean' ? savedPrefs.autoTv : true,
  videoMuted: true,
  tvMode: false,
  isIdle: false,
  customScenes: loadJSON(STORAGE_KEYS.customScenes, []), // Сохранённые ссылки YouTube
  favorites: loadJSON(STORAGE_KEYS.favorites, []),       // ID избранных сцен (⭐)
  mix: {
    isPlaying: false,
    trackIndex: 0,
    music: 0.55,
    video: 0.65,
    rain: 0.1,
    fire: 0.4,
    vinyl: 0.2,
  },
};

let idleTimeout = null;

// ================= ЭЛЕМЕНТЫ DOM =================
const el = {
  header: document.getElementById('top-header'),
  dock: document.getElementById('bottom-dock'),
  timerCard: document.getElementById('timer-card'),
  tvBtn: document.getElementById('tv-mode-btn'),
  tvLabel: document.getElementById('tv-mode-label'),
  autoTvBtn: document.getElementById('auto-tv-btn'),

  tabAtmosphere: document.getElementById('tab-atmosphere'),
  tabChallenge: document.getElementById('tab-challenge'),
  challengeBadge: document.getElementById('challenge-badge'),
  challengeIcon: document.getElementById('challenge-icon'),
  challengeName: document.getElementById('challenge-name'),
  challengePct: document.getElementById('challenge-pct'),

  timerDisplay: document.getElementById('timer-display'),
  timerEditForm: document.getElementById('timer-edit-form'),
  timerEditInput: document.getElementById('timer-edit-input'),
  stepMinusBtn: document.getElementById('step-minus-btn'),
  stepPlusBtn: document.getElementById('step-plus-btn'),
  sliderWrap: document.getElementById('duration-slider-wrap'),
  durationSlider: document.getElementById('duration-slider'),
  progressWrap: document.getElementById('progress-bar-wrap'),
  progressFill: document.getElementById('progress-bar-fill'),
  idleControls: document.getElementById('idle-controls'),
  noteInput: document.getElementById('note-input'),
  activeNote: document.getElementById('active-note'),

  startBtn: document.getElementById('start-btn'),
  pauseBtn: document.getElementById('pause-btn'),
  resetBtn: document.getElementById('reset-btn'),

  miniTimer: document.getElementById('mini-timer'),
  miniDisplay: document.getElementById('mini-timer-display'),
  miniToggleBtn: document.getElementById('mini-toggle-btn'),
  miniExitTvBtn: document.getElementById('mini-exit-tv-btn'),

  scenesList: document.getElementById('scenes-list'),
  scrollLeftBtn: document.getElementById('scroll-left-btn'),
  scrollRightBtn: document.getElementById('scroll-right-btn'),
  videoControls: document.getElementById('video-controls'),
  toggleVideoBtn: document.getElementById('toggle-video-btn'),
  toggleVideoLabel: document.getElementById('toggle-video-label'),
  toggleYtMuteBtn: document.getElementById('toggle-yt-mute-btn'),

  openLinkBtn: document.getElementById('open-link-btn'),
  closeLinkBtn: document.getElementById('close-link-btn'),
  linkPopover: document.getElementById('custom-link-popover'),
  linkForm: document.getElementById('custom-link-form'),
  urlInput: document.getElementById('custom-url-input'),
  nameInput: document.getElementById('custom-name-input'),
  urlError: document.getElementById('custom-url-error'),

  vinylDisc: document.getElementById('vinyl-disc'),
  trackTitle: document.getElementById('track-title'),
  trackArtist: document.getElementById('track-artist'),
  eqBars: document.getElementById('eq-bars'),
  musicPlayBtn: document.getElementById('music-play-btn'),
  musicNextBtn: document.getElementById('music-next-btn'),
  mixerToggleBtn: document.getElementById('mixer-toggle-btn'),
  mixerPopover: document.getElementById('mixer-popover'),
  tracksGrid: document.getElementById('tracks-grid'),

  toastStack: document.getElementById('toast-stack'),
};

// ================= ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =================
function getAllScenes() {
  return [...BUILTIN_SCENES, ...state.customScenes];
}

function getActiveScene() {
  const all = getAllScenes();
  return all.find((s) => s.id === state.sceneId) || BUILTIN_SCENES[0];
}

function savePrefs() {
  saveJSON(STORAGE_KEYS.prefs, {
    mode: state.mode,
    sceneId: state.sceneId,
    useYoutube: state.useYoutube,
    autoTv: state.autoTv,
  });
}

function showToast(title, message) {
  const box = document.createElement('div');
  box.className = 'toast glass';
  box.innerHTML = `<div class="toast-title"></div><div class="toast-msg"></div>`;
  box.querySelector('.toast-title').textContent = title;
  box.querySelector('.toast-msg').textContent = message;
  el.toastStack.appendChild(box);
  window.setTimeout(() => box.remove(), 3800);
}

// ================= ТАЙМЕР =================
const timer = new FocusTimer({
  onTick: ({ remaining, duration, progress, isRunning, isPaused }) => {
    const formatted = formatTime(remaining);
    el.timerDisplay.textContent = formatted;
    el.miniDisplay.textContent = formatted;
    el.progressFill.style.width = `${Math.round(progress * 100)}%`;

    const pctLeft = Math.max(0, Math.round((1 - progress) * 100));
    el.challengePct.textContent = `${pctLeft}%`;

    const isActive = isRunning || isPaused;
    el.stepMinusBtn.classList.toggle('is-hidden', isActive);
    el.stepPlusBtn.classList.toggle('is-hidden', isActive);
    el.sliderWrap.classList.toggle('is-hidden', isActive);
    el.progressWrap.classList.toggle('is-hidden', !isActive);
    el.idleControls.classList.toggle('is-hidden', isActive);
    el.timerDisplay.disabled = isActive;

    el.startBtn.classList.toggle('is-hidden', isRunning);
    el.startBtn.textContent = isPaused ? '▶ Продовжити' : '▶ Старт';
    el.pauseBtn.classList.toggle('is-hidden', !isRunning);
    el.resetBtn.classList.toggle('is-hidden', !isActive);
    el.miniToggleBtn.textContent = isRunning ? '⏸' : '▶';

    el.tabAtmosphere.disabled = isActive;
    el.tabChallenge.disabled = isActive;

    const noteText = el.noteInput.value.trim();
    el.activeNote.textContent = noteText;
    el.activeNote.classList.toggle('is-hidden', !(isActive && noteText));

    // Обновляем слайдер и подсветку пресетов
    if (!isActive) {
      el.durationSlider.value = String(Math.max(1, Math.min(120, Math.round(duration / 60))));
      document.querySelectorAll('.preset-btn').forEach((btn) => {
        btn.classList.toggle('is-active', Number(btn.dataset.seconds) === duration);
      });
    }

    // Синхронизируем локальный таймлапс Свечи / Льда
    videoBackdrop.syncTimelapse(progress, duration, isRunning);
  },

  onComplete: () => {
    exitTvMode();
    audioEngine.playCompleteChime();
    const scene = getActiveScene();
    const msg =
      scene.id === 'candle'
        ? 'Свічка догоріла — чудова сесія!'
        : scene.id === 'ice'
          ? 'Лід розтанув — чудова сесія!'
          : 'Сесію завершено!';
    showToast('Готово!', msg);
  },

  onDistracted: (awaySec) => {
    const mins = Math.floor(awaySec / 60);
    const secs = awaySec % 60;
    const text = mins > 0 ? (secs > 0 ? `${mins} хв ${secs} сек` : `${mins} хв`) : `${awaySec} сек`;
    showToast('З поверненням!', `Ти відволікся на ${text} — повертаємось до уроків.`);
  },
});

// ================= ТВ-ВИД И АВТО ТВ-ВИД =================
function updateVisibility() {
  const isTvActive = state.tvMode || (timer.isRunning && state.autoTv && state.isIdle);
  const chromeHidden = (state.tvMode || (timer.isRunning && state.autoTv)) && state.isIdle;

  el.timerCard.classList.toggle('is-faded', isTvActive);
  el.header.classList.toggle('is-faded', chromeHidden);
  el.dock.classList.toggle('is-faded', chromeHidden);
  el.miniTimer.classList.toggle('is-hidden', !isTvActive);

  el.tvBtn.classList.toggle('is-active', state.tvMode);
  el.tvLabel.textContent = state.tvMode ? 'Звичайний вигляд' : 'ТВ-режим';
  el.autoTvBtn.classList.toggle('is-accent', state.autoTv);

  videoBackdrop.setScrimMode(isTvActive, state.mode === 'challenge');
}

function scheduleIdle() {
  window.clearTimeout(idleTimeout);
  if (state.tvMode || (timer.isRunning && state.autoTv)) {
    const delay = state.tvMode ? 2400 : 4000;
    idleTimeout = window.setTimeout(() => {
      state.isIdle = true;
      updateVisibility();
    }, delay);
  }
}

function wakeUI() {
  if (state.isIdle) {
    state.isIdle = false;
    updateVisibility();
  }
  scheduleIdle();
}

function enterTvMode() {
  state.tvMode = true;
  state.isIdle = true;
  updateVisibility();
  if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function exitTvMode() {
  state.tvMode = false;
  state.isIdle = false;
  updateVisibility();
  if (document.fullscreenElement && document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

// ================= РЕНДЕР СЦЕН (С ИЗБРАННЫМ ⭐ В НАЧАЛЕ) =================
function renderScenes() {
  const modeScenes = getAllScenes().filter((s) => s.mode === state.mode);

  // Сортируем: все избранные сцены (⭐) всегда показываются первыми!
  modeScenes.sort((a, b) => {
    const aFav = state.favorites.includes(a.id) ? 0 : 1;
    const bFav = state.favorites.includes(b.id) ? 0 : 1;
    return aFav - bFav;
  });

  el.scenesList.innerHTML = '';

  modeScenes.forEach((scene) => {
    const isFav = state.favorites.includes(scene.id);
    const isActive = scene.id === state.sceneId;

    const card = document.createElement('div');
    card.className = `scene-card${isActive ? ' is-active' : ''}`;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.innerHTML = `
      <img src="${scene.artwork}" alt="${scene.name}" loading="lazy" />
      <div class="scene-card-overlay"></div>
      <div class="scene-card-actions">
        <button class="card-mini-btn fav-btn${isFav ? ' is-fav' : ''}" type="button" title="${isFav ? 'Прибрати з обраного' : 'В обране'}">★</button>
        ${scene.isCustom ? '<button class="card-mini-btn del-btn" type="button" title="Видалити відео">✕</button>' : ''}
      </div>
      <span class="scene-card-name"></span>
    `;
    card.querySelector('.scene-card-name').textContent = scene.name;

    // Выбор сцены по клику
    card.addEventListener('click', () => selectScene(scene.id));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectScene(scene.id);
      }
    });

    // Клик по звёздочке избранного ⭐
    card.querySelector('.fav-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleFavorite(scene.id);
    });

    // Клик по крестику удаления (только у своих сохранённых ссылок)
    const delBtn = card.querySelector('.del-btn');
    if (delBtn) {
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteCustomScene(scene.id);
      });
    }

    el.scenesList.appendChild(card);
  });

  // Скрываем стрелки и YouTube-кнопки в режиме «Свеча и Лёд»
  const isChallenge = state.mode === 'challenge';
  el.videoControls.classList.toggle('is-hidden', isChallenge);
  el.scrollLeftBtn.classList.toggle('is-hidden', modeScenes.length <= 4);
  el.scrollRightBtn.classList.toggle('is-hidden', modeScenes.length <= 4);
}

function toggleFavorite(sceneId) {
  const idx = state.favorites.indexOf(sceneId);
  if (idx >= 0) {
    state.favorites.splice(idx, 1);
  } else {
    state.favorites.unshift(sceneId);
  }
  saveJSON(STORAGE_KEYS.favorites, state.favorites);
  renderScenes();
}

function deleteCustomScene(sceneId) {
  state.customScenes = state.customScenes.filter((s) => s.id !== sceneId);
  state.favorites = state.favorites.filter((id) => id !== sceneId);
  saveJSON(STORAGE_KEYS.customScenes, state.customScenes);
  saveJSON(STORAGE_KEYS.favorites, state.favorites);

  if (state.sceneId === sceneId) {
    selectScene('fireplace');
  } else {
    renderScenes();
  }
  showToast('Видалено', 'Відео прибрано зі списку.');
}

function selectScene(sceneId) {
  state.sceneId = sceneId;
  const scene = getActiveScene();
  savePrefs();

  // Обновляем бейдж для Свечи / Льда
  const isChallenge = scene.mode === 'challenge';
  el.challengeBadge.classList.toggle('is-hidden', !isChallenge);
  if (isChallenge) {
    el.challengeIcon.textContent = scene.icon || '🕯️';
    el.challengeName.textContent = scene.name;
  }

  // Подставляем рекомендуемый микс шумов для сцены
  if (scene.mix) {
    state.mix.rain = scene.mix.rain;
    state.mix.fire = scene.mix.fire;
    state.mix.vinyl = scene.mix.vinyl;
    syncMixerUI();
    audioEngine.sync(state.mix);
  }

  videoBackdrop.setScene(scene, state.useYoutube);
  videoBackdrop.syncTimelapse(timer.progressRatio, timer.durationSeconds, timer.isRunning);
  updateVisibility();
  renderScenes();
}

function switchMode(nextMode) {
  if (timer.isRunning || timer.isPaused) return;
  state.mode = nextMode;
  el.tabAtmosphere.classList.toggle('is-active', nextMode === 'atmosphere');
  el.tabChallenge.classList.toggle('is-active', nextMode === 'challenge');
  el.tabChallenge.classList.add('is-challenge');

  const firstScene = nextMode === 'atmosphere' ? 'fireplace' : 'candle';
  selectScene(firstScene);
}

// ================= МУЗЫКА И МИКШЕР =================
function renderTracks() {
  el.tracksGrid.innerHTML = '';
  LOFI_TRACKS.forEach((track, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `track-chip${idx === state.mix.trackIndex ? ' is-active' : ''}`;
    btn.textContent = track.title;
    btn.addEventListener('click', () => {
      state.mix.trackIndex = idx;
      state.mix.isPlaying = true;
      syncAudioUI();
    });
    el.tracksGrid.appendChild(btn);
  });
}

function syncMixerUI() {
  const sliders = [
    ['slider-music', 'val-music', state.mix.music],
    ['slider-video', 'val-video', state.videoMuted ? 0 : state.mix.video],
    ['slider-rain', 'val-rain', state.mix.rain],
    ['slider-fire', 'val-fire', state.mix.fire],
    ['slider-vinyl', 'val-vinyl', state.mix.vinyl],
  ];
  sliders.forEach(([sliderId, valId, val]) => {
    document.getElementById(sliderId).value = String(val);
    document.getElementById(valId).textContent = `${Math.round(val * 100)}%`;
  });

  el.toggleYtMuteBtn.textContent = state.videoMuted ? '🔇' : '🔊';
  el.toggleYtMuteBtn.classList.toggle('is-sound-on', !state.videoMuted);
  el.toggleVideoBtn.classList.toggle('is-active', state.useYoutube);
  el.toggleVideoLabel.textContent = state.useYoutube ? 'Відео' : 'Арт';
}

function syncAudioUI() {
  const track = LOFI_TRACKS[state.mix.trackIndex % LOFI_TRACKS.length];
  el.trackTitle.textContent = track.title;
  el.trackArtist.textContent = track.artist;
  el.musicPlayBtn.textContent = state.mix.isPlaying ? '⏸' : '▶';
  el.vinylDisc.classList.toggle('is-playing', state.mix.isPlaying);
  el.eqBars.classList.toggle('is-playing', state.mix.isPlaying);
  renderTracks();
  audioEngine.sync(state.mix);
}

// ================= ОБРАБОТЧИКИ СОБЫТИЙ =================
// 1. Вкладки Атмосфера / Свеча и Лёд
el.tabAtmosphere.addEventListener('click', () => switchMode('atmosphere'));
el.tabChallenge.addEventListener('click', () => switchMode('challenge'));

// 2. ТВ-вид и Авто ТВ-вид
el.tvBtn.addEventListener('click', () => (state.tvMode ? exitTvMode() : enterTvMode()));
el.miniExitTvBtn.addEventListener('click', exitTvMode);
el.autoTvBtn.addEventListener('click', () => {
  state.autoTv = !state.autoTv;
  savePrefs();
  updateVisibility();
  scheduleIdle();
});

document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && state.tvMode) {
    state.tvMode = false;
    state.isIdle = false;
    updateVisibility();
  }
});

['mousemove', 'keydown', 'touchstart', 'pointerdown'].forEach((ev) => {
  window.addEventListener(ev, wakeUI, { passive: true });
});

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р') {
    state.tvMode ? exitTvMode() : enterTvMode();
  } else if (e.key === 'Escape') {
    exitTvMode();
  }
});

// 3. Управление таймером (Старт / Пауза / Сброс / Пресеты / Слайдер / − и + / Клик по цифрам)
el.startBtn.addEventListener('click', () => {
  timer.start();
  scheduleIdle();
});
el.pauseBtn.addEventListener('click', () => {
  timer.pause();
  state.isIdle = false;
  updateVisibility();
});
el.resetBtn.addEventListener('click', () => timer.reset());
el.miniToggleBtn.addEventListener('click', () => (timer.isRunning ? timer.pause() : timer.start()));

document.querySelectorAll('.preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => timer.setDuration(Number(btn.dataset.seconds)));
});

el.durationSlider.addEventListener('input', (e) => {
  timer.setDuration(Number(e.target.value) * 60);
});

el.stepMinusBtn.addEventListener('click', () => {
  const mins = Math.round(timer.durationSeconds / 60);
  const step = mins <= 10 ? 1 : 5;
  timer.setDuration(Math.max(1, mins - step) * 60);
});

el.stepPlusBtn.addEventListener('click', () => {
  if (timer.durationSeconds < 60) {
    timer.setDuration(5 * 60);
    return;
  }
  const mins = Math.round(timer.durationSeconds / 60);
  const step = mins < 10 ? 1 : 5;
  timer.setDuration(Math.min(180, mins + step) * 60);
});

el.timerDisplay.addEventListener('click', () => {
  if (timer.isRunning || timer.isPaused) return;
  el.timerEditInput.value = String(Math.max(1, Math.round(timer.durationSeconds / 60)));
  el.timerDisplay.classList.add('is-hidden');
  el.timerEditForm.classList.remove('is-hidden');
  el.timerEditInput.focus();
  el.timerEditInput.select();
});

function commitTimerEdit() {
  el.timerEditForm.classList.add('is-hidden');
  el.timerDisplay.classList.remove('is-hidden');
  const mins = Number(el.timerEditInput.value);
  if (Number.isFinite(mins) && mins >= 1) {
    timer.setDuration(Math.min(180, Math.round(mins)) * 60);
  }
}

el.timerEditForm.addEventListener('submit', (e) => {
  e.preventDefault();
  commitTimerEdit();
});
el.timerEditInput.addEventListener('blur', commitTimerEdit);

// 4. Лента сцен, видео-кнопки и сохранение своей ссылки YouTube
el.scrollLeftBtn.addEventListener('click', () => el.scenesList.scrollBy({ left: -260, behavior: 'smooth' }));
el.scrollRightBtn.addEventListener('click', () => el.scenesList.scrollBy({ left: 260, behavior: 'smooth' }));
el.scenesList.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
    el.scenesList.scrollLeft += e.deltaY;
  }
});

el.toggleVideoBtn.addEventListener('click', () => {
  state.useYoutube = !state.useYoutube;
  savePrefs();
  syncMixerUI();
  videoBackdrop.setScene(getActiveScene(), state.useYoutube);
});

el.toggleYtMuteBtn.addEventListener('click', () => {
  state.videoMuted = !state.videoMuted;
  if (!state.videoMuted && state.mix.video === 0) state.mix.video = 0.65;
  videoBackdrop.setYouTubeSound(state.videoMuted, state.mix.video);
  syncMixerUI();
});

el.openLinkBtn.addEventListener('click', () => {
  el.linkPopover.classList.toggle('is-hidden');
  el.mixerPopover.classList.add('is-hidden');
});
el.closeLinkBtn.addEventListener('click', () => el.linkPopover.classList.add('is-hidden'));

el.linkForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const ytId = extractYouTubeId(el.urlInput.value);
  if (!ytId) {
    el.urlError.textContent = 'Вставте коректне посилання YouTube або 11-символьний ID';
    el.urlError.classList.remove('is-hidden');
    return;
  }
  el.urlError.classList.add('is-hidden');

  const customName =
    el.nameInput.value.trim() || `Моє відео #${state.customScenes.length + 1}`;

  const newScene = {
    id: `custom_${ytId}_${Date.now()}`,
    mode: 'atmosphere',
    name: customName,
    artwork: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
    youtubeId: ytId,
    startSeconds: 0,
    isCustom: true,
    mix: { music: 0.45, rain: 0.0, fire: 0.0, vinyl: 0.15 },
  };

  state.customScenes.unshift(newScene);
  saveJSON(STORAGE_KEYS.customScenes, state.customScenes);

  state.useYoutube = true;
  el.urlInput.value = '';
  el.nameInput.value = '';
  el.linkPopover.classList.add('is-hidden');

  selectScene(newScene.id);
  showToast('Збережено!', `«${customName}» додано до списку сцен.`);
});

// 5. Виниловый плеер и ползунки микшера
el.musicPlayBtn.addEventListener('click', () => {
  state.mix.isPlaying = !state.mix.isPlaying;
  syncAudioUI();
});

el.musicNextBtn.addEventListener('click', () => {
  state.mix.trackIndex = (state.mix.trackIndex + 1) % LOFI_TRACKS.length;
  syncAudioUI();
});

el.mixerToggleBtn.addEventListener('click', () => {
  el.mixerPopover.classList.toggle('is-hidden');
  el.linkPopover.classList.add('is-hidden');
});

[
  ['slider-music', 'music'],
  ['slider-video', 'video'],
  ['slider-rain', 'rain'],
  ['slider-fire', 'fire'],
  ['slider-vinyl', 'vinyl'],
].forEach(([id, key]) => {
  document.getElementById(id).addEventListener('input', (e) => {
    const val = Number(e.target.value);
    state.mix[key] = val;
    if (key === 'video') {
      state.videoMuted = val === 0;
      videoBackdrop.setYouTubeSound(state.videoMuted, val);
    } else {
      audioEngine.sync(state.mix);
    }
    syncMixerUI();
  });
});

// ================= СТАРТ ПРИЛОЖЕНИЯ =================
el.tabAtmosphere.classList.toggle('is-active', state.mode === 'atmosphere');
el.tabChallenge.classList.toggle('is-active', state.mode === 'challenge');
el.tabChallenge.classList.add('is-challenge');
syncMixerUI();
syncAudioUI();
selectScene(state.sceneId);
timer.emitTick();
