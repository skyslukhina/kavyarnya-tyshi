/* ==========================================================================
   video.js — Управление фоновым видео:
   1) Локальные MP4-таймлапсы (Свеча и Лёд) с точной привязкой к таймеру.
   2) YouTube IFrame Player API (без API-ключей) для сцен «Атмосферы».
   ========================================================================== */

class VideoBackdrop {
  constructor() {
    this.artEl = document.getElementById('backdrop-art');
    this.videoEl = document.getElementById('backdrop-video');
    this.ytWrap = document.getElementById('youtube-wrap');
    this.scrimEl = document.getElementById('backdrop-scrim');
    this.tapBtn = document.getElementById('tap-to-play-btn');

    this.ytPlayer = null;
    this.ytReady = false;
    this.ytApiLoading = false;
    this.currentYtId = null;
    this.pendingScene = null;

    this.videoMuted = true;
    this.videoVolume = 0.65;
    this.useYoutube = true;
    this.activeScene = null;

    this.tapBtn.addEventListener('click', () => {
      if (this.ytPlayer) this.ytPlayer.playVideo();
      this.tapBtn.classList.add('is-hidden');
    });

    this.videoEl.addEventListener('loadeddata', () => {
      this.videoEl.classList.remove('is-hidden');
    });
  }

  // Переключение сцены (Атмосфера или Свеча/Лёд)
  setScene(scene, useYoutube) {
    this.activeScene = scene;
    this.useYoutube = useYoutube;
    this.artEl.src = scene.artwork;
    this.tapBtn.classList.add('is-hidden');

    // Случай 1: локальный таймлапс (Свеча / Лёд)
    if (scene.localVideo) {
      this.stopYouTube();
      this.ytWrap.classList.add('is-hidden');

      if (this.videoEl.getAttribute('src') !== scene.localVideo) {
        this.videoEl.classList.add('is-hidden');
        this.videoEl.src = scene.localVideo;
        this.videoEl.load();
      } else {
        this.videoEl.classList.remove('is-hidden');
      }
      return;
    }

    // Случай 2: YouTube-фон (или просто Арт, если видео выключено)
    this.videoEl.pause();
    this.videoEl.classList.add('is-hidden');

    if (!useYoutube || !scene.youtubeId) {
      this.stopYouTube();
      this.ytWrap.classList.add('is-hidden');
      return;
    }

    this.ytWrap.classList.remove('is-hidden');
    this.loadYouTubeVideo(scene.youtubeId, scene.startSeconds || 0);
  }

  // Синхронизирует кадр локального таймлапса (Свеча / Лёд) с таймером
  syncTimelapse(progressRatio, durationSeconds, isRunning) {
    if (!this.activeScene || !this.activeScene.localVideo) return;
    const vid = this.videoEl;
    if (!Number.isFinite(vid.duration) || vid.duration <= 0) return;

    const clamped = Math.max(0, Math.min(1, progressRatio));
    const targetTime = clamped * Math.max(0, vid.duration - 0.05);
    const idealRate = durationSeconds > 0 ? vid.duration / durationSeconds : 1;

    // Для коротких таймеров (например, демо 30 сек) воспроизводим плавно с подбором скорости
    if (isRunning && idealRate >= 0.25 && idealRate <= 4) {
      if (Math.abs(vid.playbackRate - idealRate) > 0.02) {
        vid.playbackRate = idealRate;
      }
      if (Math.abs(vid.currentTime - targetTime) > 0.45 && !vid.seeking) {
        vid.currentTime = targetTime;
      }
      if (vid.paused) vid.play().catch(() => {});
    } else {
      // Для длинных таймеров (10–180 мин) мягко сдвигаем кадр по проценту
      if (!vid.paused) vid.pause();
      if (Math.abs(vid.currentTime - targetTime) > 0.04 && !vid.seeking) {
        vid.currentTime = targetTime;
      }
    }
  }

  // Плавная регулировка звука YouTube без перезагрузки видео
  setYouTubeSound(muted, volume) {
    this.videoMuted = muted;
    this.videoVolume = volume;
    if (!this.ytReady || !this.ytPlayer) return;

    const vol = Math.max(0, Math.min(100, Math.round(volume * 100)));
    if (muted || vol === 0) {
      this.ytPlayer.mute();
    } else {
      this.ytPlayer.unMute();
      this.ytPlayer.setVolume(vol);
      this.ytPlayer.playVideo();
    }
  }

  // Адаптивное затемнение фона (светлее в ТВ-виде и на Свече/Льде)
  setScrimMode(isTvActive, isChallenge) {
    this.scrimEl.classList.toggle('is-light', isTvActive);
    this.scrimEl.classList.toggle('is-challenge', !isTvActive && isChallenge);
  }

  // --- Внутренняя работа с YouTube IFrame Player API ---
  loadYouTubeVideo(videoId, startSeconds) {
    // Если это же видео уже играет — не перезагружаем его
    if (this.ytReady && this.ytPlayer && this.currentYtId === videoId) {
      this.ytPlayer.playVideo();
      return;
    }

    this.pendingScene = { videoId, startSeconds };

    if (window.YT && window.YT.Player) {
      this.mountOrSwitchYouTube();
      return;
    }

    if (!this.ytApiLoading) {
      this.ytApiLoading = true;
      window.onYouTubeIframeAPIReady = () => this.mountOrSwitchYouTube();
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  }

  mountOrSwitchYouTube() {
    if (!this.pendingScene || !this.useYoutube || (this.activeScene && this.activeScene.localVideo)) {
      return;
    }
    const { videoId, startSeconds } = this.pendingScene;

    if (this.ytReady && this.ytPlayer) {
      this.currentYtId = videoId;
      this.ytPlayer.loadVideoById({ videoId, startSeconds });
      this.setYouTubeSound(this.videoMuted, this.videoVolume);
      return;
    }

    if (this.ytPlayer) return;

    this.currentYtId = videoId;
    const playerVars = {
      autoplay: 1,
      mute: this.videoMuted ? 1 : 0,
      controls: 0,
      playsinline: 1,
      rel: 0,
      modestbranding: 1,
      iv_load_policy: 3,
      disablekb: 1,
      fs: 0,
      start: startSeconds,
    };

    if (/^https?:\/\//i.test(window.location.origin)) {
      playerVars.origin = window.location.origin;
    }

    this.ytPlayer = new window.YT.Player('youtube-player', {
      videoId,
      playerVars,
      events: {
        onReady: () => {
          this.ytReady = true;
          this.setYouTubeSound(this.videoMuted, this.videoVolume);
          this.ytPlayer.playVideo();
        },
        onStateChange: (event) => {
          const state = event.data;
          if (state === window.YT.PlayerState.PLAYING) {
            this.ytWrap.style.opacity = '1';
            this.tapBtn.classList.add('is-hidden');
          } else if (state === window.YT.PlayerState.ENDED) {
            this.ytPlayer.seekTo(startSeconds, true);
            this.ytPlayer.playVideo();
          } else if (state === window.YT.PlayerState.PAUSED || state === window.YT.PlayerState.CUED) {
            this.tapBtn.classList.remove('is-hidden');
          }
        },
        onError: () => {
          // Если видео недоступно — мягко скрываем фрейм, оставляя красивый арт
          this.ytWrap.style.opacity = '0';
          this.tapBtn.classList.add('is-hidden');
        },
      },
    });
  }

  stopYouTube() {
    if (this.ytReady && this.ytPlayer) {
      try {
        this.ytPlayer.pauseVideo();
      } catch {
        // Игнорируем, если плеер ещё не готов
      }
    }
  }
}

const videoBackdrop = new VideoBackdrop();
