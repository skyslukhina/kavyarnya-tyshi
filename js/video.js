class VideoBackdrop {
  constructor() {
    this.artPrevEl = document.getElementById('backdrop-art-prev');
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
    this.currentArtSrc = this.artEl.getAttribute('src') || '';
    this.videoSwitchTimer = null;

    this.videoMuted = true;
    this.videoVolume = 0.65;
    this.useVideo = true;
    this.activeScene = null;

    this.tapBtn.addEventListener('click', () => {
      if (this.activeScene && this.activeScene.localLoop) {
        this.videoEl.play().catch(() => {});
      } else if (this.ytPlayer) {
        this.ytPlayer.playVideo();
      }
      this.tapBtn.classList.add('is-hidden');
    });

    this.videoEl.addEventListener('loadeddata', () => {
      if (this.activeScene && (this.activeScene.localVideo || (this.useVideo && this.activeScene.localLoop))) {
        requestAnimationFrame(() => {
          this.videoEl.classList.add('is-visible');
        });
      }
    });
  }

  crossfadeArtwork(nextSrc) {
    if (!nextSrc || this.currentArtSrc === nextSrc) return;
    const prevSrc = this.currentArtSrc;
    this.currentArtSrc = nextSrc;

    if (prevSrc) {
      this.artPrevEl.src = prevSrc;
    }

    this.artEl.classList.remove('is-visible');
    const loader = new Image();
    loader.onload = () => {
      if (this.currentArtSrc !== nextSrc) return;
      this.artEl.src = nextSrc;
      void this.artEl.offsetWidth;
      this.artEl.classList.add('is-visible');
    };
    loader.onerror = () => {
      if (this.currentArtSrc !== nextSrc) return;
      this.artEl.src = nextSrc;
      this.artEl.classList.add('is-visible');
    };
    loader.src = nextSrc;
  }

  swapLocalVideo(nextSrc, { loop, muted, volume, autoPlay }) {
    window.clearTimeout(this.videoSwitchTimer);

    const sameSrc = this.videoEl.getAttribute('src') === nextSrc;
    if (sameSrc) {
      this.videoEl.loop = loop;
      this.videoEl.muted = muted;
      this.videoEl.volume = volume;
      this.videoEl.classList.add('is-visible');
      if (autoPlay) {
        this.videoEl.play().catch(() => {});
      }
      return;
    }

    this.videoEl.classList.remove('is-visible');
    this.videoSwitchTimer = window.setTimeout(() => {
      this.videoEl.pause();
      this.videoEl.loop = loop;
      this.videoEl.playbackRate = 1;
      this.videoEl.muted = muted;
      this.videoEl.volume = volume;
      this.videoEl.src = nextSrc;
      this.videoEl.load();

      if (autoPlay) {
        this.videoEl.play().catch(() => {
          this.videoEl.muted = true;
          this.videoEl.play().catch(() => {
            this.tapBtn.classList.remove('is-hidden');
          });
        });
      }
    }, 260);
  }

  setScene(scene, useVideo) {
    this.activeScene = scene;
    this.useVideo = useVideo;
    this.crossfadeArtwork(scene.artwork);
    this.tapBtn.classList.add('is-hidden');

    if (scene.localVideo) {
      this.stopYouTube();
      this.ytWrap.classList.remove('is-visible');
      this.swapLocalVideo(scene.localVideo, {
        loop: false,
        muted: true,
        volume: 0,
        autoPlay: false,
      });
      return;
    }

    if (!useVideo) {
      this.stopYouTube();
      this.ytWrap.classList.remove('is-visible');
      window.clearTimeout(this.videoSwitchTimer);
      this.videoEl.classList.remove('is-visible');
      this.videoSwitchTimer = window.setTimeout(() => this.videoEl.pause(), 450);
      return;
    }

    if (scene.localLoop) {
      this.stopYouTube();
      this.ytWrap.classList.remove('is-visible');
      const vol = Math.max(0, Math.min(1, this.videoVolume));
      this.swapLocalVideo(scene.localLoop, {
        loop: true,
        muted: this.videoMuted || vol === 0,
        volume: vol,
        autoPlay: true,
      });
      return;
    }

    window.clearTimeout(this.videoSwitchTimer);
    this.videoEl.classList.remove('is-visible');
    this.videoSwitchTimer = window.setTimeout(() => this.videoEl.pause(), 450);

    if (!scene.youtubeId) {
      this.stopYouTube();
      this.ytWrap.classList.remove('is-visible');
      return;
    }

    this.loadYouTubeVideo(scene.youtubeId, scene.startSeconds ?? 15);
  }

  syncTimelapse(progressRatio, durationSeconds, isRunning) {
    if (!this.activeScene || !this.activeScene.localVideo) return;
    const vid = this.videoEl;
    if (!Number.isFinite(vid.duration) || vid.duration <= 0) return;

    const clamped = Math.max(0, Math.min(1, progressRatio));
    const targetTime = clamped * Math.max(0, vid.duration - 0.05);
    const idealRate = durationSeconds > 0 ? vid.duration / durationSeconds : 1;

    if (isRunning && idealRate >= 0.25 && idealRate <= 4) {
      if (Math.abs(vid.playbackRate - idealRate) > 0.02) {
        vid.playbackRate = idealRate;
      }
      if (Math.abs(vid.currentTime - targetTime) > 0.45 && !vid.seeking) {
        vid.currentTime = targetTime;
      }
      if (vid.paused) vid.play().catch(() => {});
    } else {
      if (!vid.paused) vid.pause();
      if (Math.abs(vid.currentTime - targetTime) > 0.04 && !vid.seeking) {
        vid.currentTime = targetTime;
      }
    }
  }

  setYouTubeSound(muted, volume) {
    this.videoMuted = muted;
    this.videoVolume = volume;

    if (this.activeScene && this.activeScene.localLoop) {
      const vol = Math.max(0, Math.min(1, volume));
      this.videoEl.muted = muted || vol === 0;
      this.videoEl.volume = vol;
      if (!this.videoEl.muted && this.videoEl.paused && this.useVideo) {
        this.videoEl.play().catch(() => {});
      }
      return;
    }

    if (!this.ytReady || !this.ytPlayer) return;
    const volPct = Math.max(0, Math.min(100, Math.round(volume * 100)));
    if (muted || volPct === 0) {
      this.ytPlayer.mute();
    } else {
      this.ytPlayer.unMute();
      this.ytPlayer.setVolume(volPct);
      this.ytPlayer.playVideo();
    }
  }

  setScrimMode(isTvActive, isChallenge) {
    this.scrimEl.classList.toggle('is-light', isTvActive);
    this.scrimEl.classList.toggle('is-challenge', !isTvActive && isChallenge);
  }

  loadYouTubeVideo(videoId, startSeconds) {
    if (this.ytReady && this.ytPlayer && this.currentYtId === videoId) {
      this.ytPlayer.playVideo();
      this.ytWrap.classList.add('is-visible');
      return;
    }

    this.ytWrap.classList.remove('is-visible');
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
    if (
      !this.pendingScene ||
      !this.useVideo ||
      (this.activeScene && (this.activeScene.localVideo || this.activeScene.localLoop))
    ) {
      return;
    }
    const { videoId, startSeconds } = this.pendingScene;

    if (this.ytReady && this.ytPlayer) {
      this.currentYtId = videoId;
      this.ytWrap.classList.remove('is-visible');
      if (this.videoMuted) this.ytPlayer.mute();
      this.ytPlayer.loadVideoById({ videoId, startSeconds });
      return;
    }

    if (this.ytPlayer) return;

    this.currentYtId = videoId;
    const playerVars = {
      autoplay: 1,
      mute: 1,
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
          if (startSeconds > 0) {
            this.ytPlayer.seekTo(startSeconds, true);
          }
          this.ytPlayer.playVideo();
        },
        onStateChange: (event) => {
          const state = event.data;
          if (state === window.YT.PlayerState.PLAYING) {
            this.ytWrap.classList.add('is-visible');
            this.tapBtn.classList.add('is-hidden');
          } else if (state === window.YT.PlayerState.ENDED) {
            this.ytPlayer.seekTo(startSeconds, true);
            this.ytPlayer.playVideo();
          } else if (state === window.YT.PlayerState.PAUSED || state === window.YT.PlayerState.CUED) {
            this.ytWrap.classList.remove('is-visible');
            this.tapBtn.classList.remove('is-hidden');
          }
        },
        onError: () => {
          this.ytWrap.classList.remove('is-visible');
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
      }
    }
  }
}

const videoBackdrop = new VideoBackdrop();
