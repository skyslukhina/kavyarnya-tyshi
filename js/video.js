class VideoBackdrop {
  constructor() {
    const backdrop = document.querySelector('.backdrop');
    this.artPrevEl = document.getElementById('backdrop-art-prev');
    this.artEl = document.getElementById('backdrop-art');

    const ensureVideo = (id) => {
      let v = document.getElementById(id);
      if (!v && backdrop) {
        v = document.createElement('video');
        v.id = id;
        v.className = 'backdrop-video';
        v.muted = true;
        v.playsInline = true;
        v.preload = 'auto';
        backdrop.insertBefore(v, document.getElementById('youtube-wrap'));
      }
      return v;
    };

    this.videos = [
      ensureVideo('backdrop-video-a'),
      ensureVideo('backdrop-video-b'),
    ];
    this.activeSlot = 0;
    this.swapId = 0;
    this.cleanupTimer = null;

    this.ytWrap = document.getElementById('youtube-wrap');
    this.scrimEl = document.getElementById('backdrop-scrim');
    this.tapBtn = document.getElementById('tap-to-play-btn');

    this.ytPlayer = null;
    this.ytReady = false;
    this.ytApiLoading = false;
    this.currentYtId = null;
    this.pendingScene = null;
    this.currentArtSrc = this.artEl ? (this.artEl.getAttribute('src') || '') : '';

    this.videoMuted = true;
    this.videoVolume = 0.65;
    this.useVideo = true;
    this.activeScene = null;

    this.tapBtn.addEventListener('click', () => {
      if (this.activeScene && this.activeScene.localLoop) {
        this.currentVideo().play().catch(() => {});
      } else if (this.ytPlayer) {
        this.ytPlayer.playVideo();
      }
      this.tapBtn.classList.add('is-hidden');
    });
  }

  currentVideo() {
    return this.videos[this.activeSlot];
  }

  standbyVideo() {
    return this.videos[1 - this.activeSlot];
  }

  crossfadeArtwork(nextSrc) {
    if (!nextSrc || this.currentArtSrc === nextSrc) return;
    const prevSrc = this.currentArtSrc;
    this.currentArtSrc = nextSrc;

    if (prevSrc && this.artPrevEl) {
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

  hideAllLocalVideos() {
    this.swapId += 1;
    window.clearTimeout(this.cleanupTimer);
    this.videos.forEach((v) => {
      v.classList.remove('is-visible', 'is-front');
    });
    this.cleanupTimer = window.setTimeout(() => {
      this.videos.forEach((v) => v.pause());
    }, 800);
  }

  swapLocalVideo(nextSrc, { loop, muted, volume, autoPlay }) {
    const cur = this.currentVideo();
    if (cur.getAttribute('src') === nextSrc && cur.classList.contains('is-visible')) {
      cur.loop = loop;
      cur.muted = muted;
      cur.volume = volume;
      if (autoPlay && cur.paused) cur.play().catch(() => {});
      return;
    }

    const token = ++this.swapId;
    window.clearTimeout(this.cleanupTimer);

    const nextSlot = 1 - this.activeSlot;
    const incoming = this.videos[nextSlot];
    const outgoing = cur;

    incoming.pause();
    incoming.classList.remove('is-visible', 'is-front');
    incoming.loop = loop;
    incoming.playbackRate = 1;
    incoming.muted = muted;
    incoming.volume = volume;

    const revealIncoming = () => {
      if (this.swapId !== token) return;
      this.activeSlot = nextSlot;

      outgoing.classList.remove('is-front');
      incoming.classList.add('is-front');
      void incoming.offsetWidth;
      incoming.classList.add('is-visible');

      if (autoPlay) {
        incoming.play().catch(() => {
          incoming.muted = true;
          incoming.play().catch(() => {
            this.tapBtn.classList.remove('is-hidden');
          });
        });
      }

      this.cleanupTimer = window.setTimeout(() => {
        if (this.swapId !== token) return;
        outgoing.classList.remove('is-visible');
        outgoing.pause();
        outgoing.muted = true;
      }, 780);
    };

    let revealed = false;
    const onReady = () => {
      if (revealed) return;
      revealed = true;
      incoming.onloadeddata = null;
      incoming.oncanplay = null;
      revealIncoming();
    };

    incoming.onloadeddata = onReady;
    incoming.oncanplay = onReady;

    incoming.src = nextSrc;
    incoming.load();
    if (incoming.readyState >= 2) {
      onReady();
    }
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
      this.hideAllLocalVideos();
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

    this.hideAllLocalVideos();

    if (!scene.youtubeId) {
      this.stopYouTube();
      this.ytWrap.classList.remove('is-visible');
      return;
    }

    this.loadYouTubeVideo(scene.youtubeId, scene.startSeconds ?? 15);
  }

  syncTimelapse(progressRatio, durationSeconds, isRunning) {
    if (!this.activeScene || !this.activeScene.localVideo) return;
    const vid = this.currentVideo();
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
      const vid = this.currentVideo();
      const vol = Math.max(0, Math.min(1, volume));
      vid.muted = muted || vol === 0;
      vid.volume = vol;
      if (!vid.muted && vid.paused && this.useVideo) {
        vid.play().catch(() => {});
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
