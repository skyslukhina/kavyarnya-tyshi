/* ==========================================================================
   audio.js — Плеер локальных MP3-треков и генератор атмосферных шумов
   (дождь, треск камина, шум виниловой пластинки) на базе Web Audio API.
   ========================================================================== */

class AudioEngine {
  constructor() {
    this.audioEl = new Audio();
    this.audioEl.loop = true;
    this.audioEl.preload = 'auto';

    this.ctx = null;
    this.masterGain = null;
    this.rainGain = null;
    this.fireGain = null;
    this.vinylGain = null;
    this.currentSrc = '';
  }

  // Создаём Web Audio граф при первом клике пользователя (требование браузеров)
  initContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(ctx.destination);

    // 1. Шум дождя (розовый шум через полосовой фильтр)
    this.rainGain = this.createAmbientLayer(ctx, 'pink', 'bandpass', 1150, 0.55);
    // 2. Треск камина (коричневый шум + редкие искры через низкочастотный фильтр)
    this.fireGain = this.createAmbientLayer(ctx, 'brown', 'lowpass', 480, 1);
    // 3. Шум винила (тихое потрескивание через высокочастотный фильтр)
    this.vinylGain = this.createAmbientLayer(ctx, 'vinyl', 'highpass', 1800, 1);
  }

  createAmbientLayer(ctx, type, filterType, frequency, q) {
    const gain = ctx.createGain();
    gain.gain.value = 0;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;

    const source = ctx.createBufferSource();
    source.buffer = this.generateNoiseBuffer(ctx, 4, type);
    source.loop = true;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    source.start();

    return gain;
  }

  generateNoiseBuffer(ctx, seconds, type) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.055;
        b1 = 0.985 * b1 + w * 0.075;
        b2 = 0.95 * b2 + w * 0.15;
        data[i] = (b0 + b1 + b2 + w * 0.25) * 0.06;
      }
    } else if (type === 'brown') {
      let last = 0;
      for (let i = 0; i < length; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        const crackle = Math.random() > 0.9987 ? (Math.random() * 0.6 - 0.3) : 0;
        data[i] = last * 2.1 + crackle;
      }
    } else {
      for (let i = 0; i < length; i++) {
        const hiss = (Math.random() * 2 - 1) * 0.015;
        const pop = Math.random() > 0.9992 ? (Math.random() * 0.4 - 0.2) : 0;
        data[i] = hiss + pop;
      }
    }
    return buffer;
  }

  // Синхронизирует состояние плеера и громкости микшера
  sync(mix) {
    const track = LOFI_TRACKS[mix.trackIndex % LOFI_TRACKS.length];

    if (!mix.isPlaying) {
      if (!this.audioEl.paused) this.audioEl.pause();
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      }
      return;
    }

    // Запускаем локальный MP3
    this.audioEl.volume = Math.max(0, Math.min(1, mix.music));
    if (this.currentSrc !== track.src) {
      this.currentSrc = track.src;
      this.audioEl.src = track.src;
      this.audioEl.currentTime = 0;
    }
    if (this.audioEl.paused) {
      this.audioEl.play().catch(() => {});
    }

    // Обновляем громкость атмосферных шумов
    this.initContext();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(0.9, now, 0.18);
    this.rainGain.gain.setTargetAtTime(mix.rain * 0.42, now, 0.12);
    this.fireGain.gain.setTargetAtTime(mix.fire * 0.32, now, 0.12);
    this.vinylGain.gain.setTargetAtTime(mix.vinyl * 0.34, now, 0.12);
  }

  // Мягкий аккорд-колокольчик при завершении таймера
  playCompleteChime() {
    this.initContext();
    if (!this.ctx) return;
    const notes = [392.0, 493.88, 587.33, 783.99];
    const now = this.ctx.currentTime;

    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.0001, now + i * 0.09);
      gain.gain.linearRampToValueAtTime(0.09, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.09 + 0.55);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.6);
    });
  }
}

const audioEngine = new AudioEngine();
