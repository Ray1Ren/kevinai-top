/**
 * AssetBank + Seamless Web Video Transport + Preloader + Ambient SceneBed.
 */

export function assetUrl(relPath) {
  const base = (window.JHY_CONFIG && window.JHY_CONFIG.mediaBase) || "";
  const cleanBase = base ? (base.endsWith("/") ? base : `${base}/`) : "./";
  const cleanRel = relPath.startsWith("/") ? relPath.slice(1) : relPath;
  return `${cleanBase}assets/${cleanRel}`;
}

export class AssetBank {
  constructor(onImageReady) {
    this.onImageReady = onImageReady || (() => {});
    this.platesMeta = {};
    this.plateImages = new Map();
    this.ui = {};
    this.chapterPosters = new Map();
  }

  async boot() {
    const [story, words, subs, chapters, plates] = await Promise.all([
      fetch(assetUrl("data/story.json")).then((r) => r.json()),
      fetch(assetUrl("data/words.json")).then((r) => r.json()),
      fetch(assetUrl("data/subtitles.json")).then((r) => r.json()),
      fetch(assetUrl("data/chapters.json")).then((r) => r.json()),
      fetch(assetUrl("data/plates.json")).then((r) => r.json()),
    ]);
    this.platesMeta = plates;

    // Preload critical UI sprites & backgrounds
    const uiKeys = [
      ["voyage", "ui/voyage.webp"],
      ["fork", "ui/fork.webp"],
      ["nameplate", "ui/nameplate.webp"],
      ["night", "ui/night.webp"],
      ["cover", "ui/cover.webp"],
    ];
    await Promise.all(
      uiKeys.map(
        ([k, p]) =>
          new Promise((resolve) => {
            const img = new Image();
            img.decoding = "async";
            img.onload = () => {
              this.ui[k] = img;
              resolve();
            };
            img.onerror = () => resolve();
            img.src = assetUrl(p);
          })
      )
    );

    // Warm essential silk/dusk plates + chapter home & wait posters so choices NEVER flash black
    for (const k of ["travel-silk", "dusk", "night", "silk"]) {
      this.getPlate(k);
    }
    for (const ch of chapters) {
      if (ch.poster) this.getChapterPoster(ch.id, ch.poster);
      if (ch.waitPosters) {
        for (const wp of Object.values(ch.waitPosters)) {
          this.getChapterPoster(ch.id, wp);
        }
      }
    }

    return { story, words, subs, chapters, plates };
  }

  plateMeta(key, small = false) {
    return (small && this.platesMeta[`${key}.thumb`]) || this.platesMeta[key] || null;
  }

  getPlate(key, small = false) {
    const meta = this.plateMeta(key, small);
    if (!meta) return null;
    const file = meta.file;
    if (this.plateImages.has(file)) return this.plateImages.get(file);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => this.onImageReady();
    img.src = assetUrl(`plates/${file}`);
    this.plateImages.set(file, img);
    return img;
  }

  getChapterPoster(chapterId, file) {
    const rel = `chapters/${chapterId}/${file}`;
    if (this.chapterPosters.has(rel)) return this.chapterPosters.get(rel);
    const img = new Image();
    img.decoding = "async";
    img.onload = () => this.onImageReady();
    img.src = assetUrl(rel);
    this.chapterPosters.set(rel, img);
    return img;
  }
}

export class VideoTransport {
  constructor(videoEl, holdCanvas, bufferEl) {
    this.video = videoEl;
    this.holdCanvas = holdCanvas;
    this.bufferEl = bufferEl;
    this.generation = 0;
    this.ready = false;
    this.failed = false;
    this.limit = Infinity;
    this.currentUrl = "";
    this.ended = null;
    this.problem = null;
    this._rate = 1;
    this._volume = 1;
    this._muted = false;
    this._endFired = false;
    this._bufferTimer = null;

    this.video.addEventListener("ended", () => {
      if (this.ready && !this._endFired) {
        this._endFired = true;
        if (this.ended) this.ended();
      }
    });
    this.video.addEventListener("waiting", () => {
      if (!this.bufferEl || !this.ready) return;
      clearTimeout(this._bufferTimer);
      this._bufferTimer = setTimeout(() => {
        if (this.video.readyState < 3 && !this.video.paused) {
          this.bufferEl.classList.remove("hidden");
        }
      }, 380);
    });
    const clearBuf = () => {
      clearTimeout(this._bufferTimer);
      if (this.bufferEl) this.bufferEl.classList.add("hidden");
    };
    this.video.addEventListener("playing", clearBuf);
    this.video.addEventListener("pause", clearBuf);
    this.video.addEventListener("canplay", clearBuf);
    this.video.addEventListener("error", () => {
      if (this.currentUrl) this.fail();
    });
  }

  get now() {
    const t = this.video.currentTime;
    return Number.isFinite(t) ? t : 0;
  }

  get paused() {
    return this.video.paused;
  }

  setVolume(vol) {
    this._volume = Math.max(0, Math.min(1, vol));
    this.video.volume = this._volume;
  }

  setRate(rate) {
    this._rate = rate;
    this.video.playbackRate = rate;
    this.video.defaultPlaybackRate = rate;
  }

  setMuted(m) {
    this._muted = Boolean(m);
    this.video.muted = this._muted;
  }

  holdFrame() {
    if (!this.holdCanvas) return;
    if (this.video.readyState >= 2 && this.video.videoWidth > 0) {
      this.holdCanvas.width = this.video.videoWidth;
      this.holdCanvas.height = this.video.videoHeight;
      const ctx = this.holdCanvas.getContext("2d");
      ctx.drawImage(this.video, 0, 0, this.holdCanvas.width, this.holdCanvas.height);
      this.holdCanvas.classList.remove("hidden");
    }
  }

  holdImage(imgOrCanvas) {
    if (!this.holdCanvas || !imgOrCanvas) return;
    const w = imgOrCanvas.videoWidth || imgOrCanvas.naturalWidth || imgOrCanvas.width;
    const h = imgOrCanvas.videoHeight || imgOrCanvas.naturalHeight || imgOrCanvas.height;
    if (!w || !h) return;
    this.holdCanvas.width = w;
    this.holdCanvas.height = h;
    const ctx = this.holdCanvas.getContext("2d");
    ctx.drawImage(imgOrCanvas, 0, 0, w, h);
    this.holdCanvas.classList.remove("hidden");
  }

  clearHold() {
    if (this.holdCanvas) this.holdCanvas.classList.add("hidden");
  }

  reveal() {
    if (!this.holdCanvas) return;
    if (this.video.readyState >= 2) {
      requestAnimationFrame(() => this.clearHold());
    } else {
      const gen = this.generation;
      const onCan = () => {
        if (gen === this.generation) requestAnimationFrame(() => this.clearHold());
      };
      this.video.addEventListener("loadeddata", onCan, { once: true });
    }
  }

  captureDataCanvas() {
    if (this.video.readyState < 2 || !this.video.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = this.video.videoWidth;
    c.height = this.video.videoHeight;
    c.getContext("2d").drawImage(this.video, 0, 0, c.width, c.height);
    return c;
  }

  reset() {
    this.generation += 1;
    this.video.pause();
    this.ready = false;
    this.failed = false;
    this._endFired = false;
    clearTimeout(this._bufferTimer);
    if (this.bufferEl) this.bufferEl.classList.add("hidden");
  }

  open(url, at, through, muted, onReady) {
    this.generation += 1;
    const gen = this.generation;
    this.video.pause();
    this.ready = false;
    this.failed = false;
    this._endFired = false;
    this.limit = through;
    this.setMuted(muted);
    this.video.volume = this._volume;
    this.video.playbackRate = this._rate;

    const fullUrl = new URL(url, window.location.href).href;
    const sameUrl = this.currentUrl === fullUrl;

    const finishSeek = () => {
      if (gen !== this.generation || this.failed || this.ready) return;
      this.ready = true;
      if (onReady) onReady();
    };

    const doSeek = () => {
      if (gen !== this.generation || this.failed) return;
      const clamped = Math.max(0, Math.min(at, Number.isFinite(this.video.duration) ? this.video.duration : at));
      if (Math.abs(this.video.currentTime - clamped) < 0.008) {
        // On iOS Safari, assigning currentTime = 0 when already 0 does NOT fire 'seeked'!
        if (this.video.readyState >= 2) {
          finishSeek();
        } else {
          const onData = () => finishSeek();
          this.video.addEventListener("loadeddata", onData, { once: true });
          this.video.addEventListener("canplay", onData, { once: true });
          // If metadata is ready at t=0 and browser defers loadeddata until play(), mark ready after short grace
          setTimeout(() => {
            if (gen === this.generation && !this.ready && !this.failed && this.video.readyState >= 1) {
              finishSeek();
            }
          }, 450);
        }
        return;
      }
      const onSeeked = () => finishSeek();
      this.video.addEventListener("seeked", onSeeked, { once: true });
      try {
        this.video.currentTime = clamped;
      } catch (_) {
        finishSeek();
      }
      setTimeout(() => {
        if (gen === this.generation && !this.ready && !this.failed && this.video.readyState >= 1) {
          finishSeek();
        }
      }, 1500);
    };

    if (sameUrl && this.video.readyState >= 1) {
      doSeek();
      return;
    }

    this.currentUrl = fullUrl;
    if (this.bufferEl) {
      clearTimeout(this._bufferTimer);
      this._bufferTimer = setTimeout(() => {
        if (gen === this.generation && !this.ready) this.bufferEl.classList.remove("hidden");
      }, 350);
    }

    if (!sameUrl || !this.video.src) {
      this.video.src = fullUrl;
      this.video.load();
    } else if (this.video.error || this.video.networkState !== 2) {
      this.video.load();
    }
    this.video.addEventListener(
      "loadedmetadata",
      () => {
        if (gen !== this.generation) return;
        this.video.volume = this._volume;
        this.video.playbackRate = this._rate;
        this.video.muted = this._muted;
        doSeek();
      },
      { once: true }
    );
  }

  locate(t, done) {
    this.generation += 1;
    const gen = this.generation;
    this.ready = false;
    this._endFired = false;
    this.video.pause();
    const target = Math.max(0, t);
    if (Math.abs(this.video.currentTime - target) < 0.008) {
      this.ready = true;
      if (done) done();
      return;
    }
    const finish = () => {
      if (gen !== this.generation || this.failed || this.ready) return;
      this.ready = true;
      if (done) done();
    };
    this.video.addEventListener("seeked", finish, { once: true });
    try {
      this.video.currentTime = target;
    } catch (_) {
      finish();
    }
    setTimeout(() => {
      if (gen === this.generation && !this.ready && !this.failed && this.video.readyState >= 1) {
        finish();
      }
    }, 1500);
  }

  play(onBlocked = null) {
    this.video.playbackRate = this._rate;
    this.video.volume = this._volume;
    this.video.muted = this._muted;
    const p = this.video.play();
    if (p && typeof p.catch === "function") {
      p.catch((err) => {
        if (onBlocked) onBlocked(err);
      });
    }
  }

  unlockFromGesture(primeUrl = null) {
    // Bless the media element for UNMUTED playback inside a user tap gesture (iOS Safari + Android Chrome / WeChat).
    // Calling play() while muted does NOT lift the audio autoplay restriction in WebKit or Blink.
    if (this._unlocked) return;
    this._unlocked = true;
    try {
      if (primeUrl && !this.currentUrl) {
        const fullUrl = new URL(primeUrl, window.location.href).href;
        this.currentUrl = fullUrl;
        this.video.src = fullUrl;
      }
      this.video.muted = false;
      const p = this.video.play();
      this.video.pause();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (_) {}
  }

  pause() {
    this.video.pause();
  }

  checkLimit() {
    if (!this.ready || this.failed || this.video.paused || this._endFired) return;
    if (this.now >= this.limit - 0.002) {
      this._endFired = true;
      this.video.pause();
      if (this.ended) this.ended();
    }
  }

  fail() {
    if (this.failed) return;
    this.video.pause();
    this.ready = false;
    this.failed = true;
    clearTimeout(this._bufferTimer);
    if (this.bufferEl) this.bufferEl.classList.add("hidden");
    if (this.problem) this.problem();
  }
}

export class BackdropPlayer {
  constructor(layerEl, posterEl, videoEl) {
    this.layer = layerEl;
    this.poster = posterEl;
    this.video = videoEl;
    this.key = "";
    this.hidden = false;
    this.wantsPlay = true;
    this._revealed = false;

    const revealIfDecoded = () => {
      if (!this.hidden && this.video.videoWidth > 0 && this.video.readyState >= 2 && !this.video.paused) {
        this._revealed = true;
        this.poster.classList.add("revealed");
      }
    };
    const retryIfWanted = () => {
      if (!this.hidden && this.wantsPlay && this.video.paused) {
        this.tryResume();
      } else {
        revealIfDecoded();
      }
    };

    this.video.addEventListener("playing", revealIfDecoded);
    this.video.addEventListener("timeupdate", () => {
      if (this.video.currentTime > 0.02) revealIfDecoded();
    });
    this.video.addEventListener("loadeddata", retryIfWanted);
    this.video.addEventListener("canplay", retryIfWanted);
    this.video.addEventListener("error", () => {
      this._revealed = false;
      this.poster.classList.remove("revealed");
    });

    // WeChat iOS/Android WebView autoplay hook
    document.addEventListener(
      "WeixinJSBridgeReady",
      () => {
        if (!this.hidden && this.wantsPlay) this.tryResume();
      },
      false
    );

    // If native HTML autoplay already started playing during boot, reflect it immediately
    revealIfDecoded();
  }

  stop() {
    this.video.pause();
    this._revealed = false;
    this.poster.classList.remove("revealed");
    this.key = "";
    this.hidden = true;
    this.wantsPlay = false;
    this.layer.classList.add("hidden");
  }

  show(key, movieUrl, posterUrl, play) {
    const wasHidden = this.hidden;
    this.hidden = false;
    this.wantsPlay = Boolean(play);
    this.layer.classList.remove("hidden");

    const fullMovieUrl = movieUrl ? new URL(movieUrl, window.location.href).href : "";
    const curMovieUrl = this.video.currentSrc || this.video.src || "";
    const sameMovie = Boolean(fullMovieUrl && curMovieUrl === fullMovieUrl);

    if (this.key !== key) {
      this.key = key;
      const alreadyPlayingSame = sameMovie && !this.video.paused && this.video.readyState >= 2 && this.video.videoWidth > 0;

      if (posterUrl) {
        const fullPosterUrl = new URL(posterUrl, window.location.href).href;
        if (this.poster.src !== fullPosterUrl) {
          this.poster.src = posterUrl;
        }
        this.video.poster = posterUrl;
      }

      if (alreadyPlayingSame) {
        this._revealed = true;
        this.poster.classList.add("revealed");
      } else {
        this._revealed = false;
        this.poster.classList.remove("revealed");
      }

      this.video.muted = true;
      this.video.defaultMuted = true;
      this.video.loop = true;
      this.video.playsInline = true;
      this.video.setAttribute("muted", "");
      this.video.setAttribute("playsinline", "");
      this.video.setAttribute("webkit-playsinline", "true");

      if (movieUrl && !sameMovie) {
        this.video.src = fullMovieUrl;
        this.video.load();
      } else if (movieUrl && this.video.readyState === 0 && this.video.networkState !== 2) {
        this.video.load();
      }
    }

    if (play) {
      this.tryResume();
      if (wasHidden) {
        requestAnimationFrame(() => {
          if (!this.hidden && this.wantsPlay && this.video.paused) this.tryResume();
        });
      }
    } else {
      this.video.pause();
    }
  }

  unlockFromGesture() {
    if (this._unlocked) return;
    this._unlocked = true;
    try {
      this.video.muted = true;
      this.video.defaultMuted = true;
      const p = this.video.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (!this.wantsPlay || this.hidden) this.video.pause();
          else if (this.video.videoWidth > 0 && this.video.readyState >= 2) {
            this._revealed = true;
            this.poster.classList.add("revealed");
          }
        }).catch(() => {});
      }
    } catch (_) {}
  }

  tryResume() {
    if (this.hidden || !this.wantsPlay) return;
    if (!this.video.src && !this.video.currentSrc) return;
    this.video.muted = true;
    this.video.defaultMuted = true;
    this.video.playsInline = true;

    const attempt = () => {
      if (this.hidden || !this.wantsPlay) return;
      const p = this.video.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (!this.hidden && this.video.videoWidth > 0 && this.video.readyState >= 2) {
            this._revealed = true;
            this.poster.classList.add("revealed");
          }
        }).catch(() => {
          // Blocked by mobile Low Power Mode / strict WebView: keep crisp poster covering video
          if (this.video.paused) {
            this._revealed = false;
            this.poster.classList.remove("revealed");
          }
        });
      }
    };

    attempt();
    if (this.video.paused && window.WeixinJSBridge && typeof window.WeixinJSBridge.invoke === "function") {
      try {
        window.WeixinJSBridge.invoke("getNetworkType", {}, () => {
          if (!this.hidden && this.wantsPlay && this.video.paused) attempt();
        });
      } catch (_) {}
    }
  }

  captureExitFrame() {
    if (this.hidden) return null;
    if (this._revealed && this.video.readyState >= 2 && this.video.videoWidth) return this.video;
    if (this.poster.complete && this.poster.naturalWidth) return this.poster;
    return null;
  }
}

export class MediaPreloader {
  constructor(poolEl) {
    this.poolEl = poolEl;
    this.cache = new Map();
  }

  warm(urls) {
    for (const url of urls) {
      if (!url || this.cache.has(url)) continue;
      if (this.cache.size >= 5) {
        const oldestKey = this.cache.keys().next().value;
        const oldEl = this.cache.get(oldestKey);
        if (oldEl) {
          oldEl.src = "";
          oldEl.remove();
        }
        this.cache.delete(oldestKey);
      }
      const v = document.createElement("video");
      v.preload = "auto";
      v.muted = true;
      v.playsInline = true;
      v.src = url;
      v.load();
      this.poolEl.appendChild(v);
      this.cache.set(url, v);
    }
  }
}
