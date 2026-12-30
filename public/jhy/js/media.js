/**
 * Zero-Interruption Media Engine:
 * 1. Branch-Lookahead Blob Preloader with safe 120 MB LRU eviction (0ms branch click startup).
 * 2. Double-Buffered A/B <video> transport with monotonic transitionEpoch guard & hold-canvas bridge.
 * 3. Sample-accurate Web Audio sync engine for Voyage conditional audio slots, wait loops, and QTE hold beds.
 * 4. Voyage video memories use one visible layer and a spare for adjacent clips.
 */

export function assetUrl(relPath) {
  const base = (window.JHY_CONFIG && window.JHY_CONFIG.mediaBase) || "";
  const cleanBase = base ? (base.endsWith("/") ? base : `${base}/`) : "./";
  const cleanRel = relPath.startsWith("/") ? relPath.slice(1) : relPath;
  const ver = window.JHY_CONFIG && window.JHY_CONFIG.appVersion;
  const qs = ver ? `?v=${encodeURIComponent(ver)}` : "";
  return `${cleanBase}assets/${cleanRel}${qs}`;
}

export function mediaUrl(file) {
  return assetUrl(`media/${file}`);
}

function defaultBlobBudgetBytes() {
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") ||
    Math.min(window.innerWidth || 1280, window.innerHeight || 720) <= 640;
  return isMobile ? 160 * 1024 * 1024 : 320 * 1024 * 1024;
}

export class BlobPreloader {
  constructor(maxBytes = defaultBlobBudgetBytes(), maxConcurrent = 3) {
    this.maxBytes = maxBytes;
    this.maxConcurrent = maxConcurrent;
    this.entries = new Map(); // url -> { blobUrl, bytes, lastUsed }
    this.inflight = new Map(); // url -> Promise
    this.queue = [];
    this.activeCount = 0;
    this.totalBytes = 0;
    this.pinned = new Set();
    this.hits = 0;
    this.misses = 0;
  }

  setPinned(urls) {
    this.pinned = new Set(urls.filter(Boolean));
    // Reclaim stale unpinned Blobs promptly if pool exceeds 85% of budget
    if (this.totalBytes > this.maxBytes * 0.85) {
      this._evictIfNeeded(Math.ceil(this.maxBytes * 0.15));
    }
  }

  has(url) {
    return this.entries.has(url);
  }

  resolve(url) {
    const entry = this.entries.get(url);
    if (entry) {
      entry.lastUsed = performance.now();
      this.hits += 1;
      return { src: entry.blobUrl, fromBlob: true };
    }
    this.misses += 1;
    return { src: url, fromBlob: false };
  }

  prefetch(urls, priority = false) {
    const list = Array.isArray(urls) ? urls : [urls];
    for (const url of list) {
      if (!url || this.entries.has(url) || this.inflight.has(url)) continue;
      if (this.queue.includes(url)) {
        if (priority) {
          this.queue = [url, ...this.queue.filter((u) => u !== url)];
        }
        continue;
      }
      if (priority) this.queue.unshift(url);
      else this.queue.push(url);
    }
    this._pump();
  }

  async ensure(url) {
    if (!url) return null;
    if (this.entries.has(url)) {
      this.entries.get(url).lastUsed = performance.now();
      return this.entries.get(url).blobUrl;
    }
    if (this.inflight.has(url)) return this.inflight.get(url);
    this.prefetch([url], true);
    if (this.inflight.has(url)) return this.inflight.get(url);
    return new Promise((resolve) => {
      const check = () => {
        if (this.entries.has(url)) return resolve(this.entries.get(url).blobUrl);
        if (this.inflight.has(url)) return this.inflight.get(url).then(resolve);
        setTimeout(check, 40);
      };
      check();
    });
  }

  _pump() {
    while (this.activeCount < this.maxConcurrent && this.queue.length > 0) {
      const url = this.queue.shift();
      if (!url || this.entries.has(url) || this.inflight.has(url)) continue;
      this.activeCount += 1;
      const p = this._fetchOne(url).finally(() => {
        this.activeCount -= 1;
        this.inflight.delete(url);
        this._pump();
      });
      this.inflight.set(url, p);
    }
  }

  async _fetchOne(url) {
    try {
      const resp = await fetch(url, { credentials: "same-origin" });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      const bytes = blob.size;
      this._evictIfNeeded(bytes);
      const blobUrl = URL.createObjectURL(blob);
      this.entries.set(url, { blobUrl, bytes, lastUsed: performance.now() });
      this.totalBytes += bytes;
      return blobUrl;
    } catch (_) {
      return null;
    }
  }

  _evictIfNeeded(neededBytes) {
    if (this.totalBytes + neededBytes <= this.maxBytes) return;
    const candidates = Array.from(this.entries.entries())
      .filter(([u]) => !this.pinned.has(u))
      .sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    for (const [url, entry] of candidates) {
      if (this.totalBytes + neededBytes <= this.maxBytes) break;
      try {
        URL.revokeObjectURL(entry.blobUrl);
      } catch (_) {}
      this.entries.delete(url);
      this.totalBytes = Math.max(0, this.totalBytes - entry.bytes);
    }
  }

  stats() {
    return {
      cachedCount: this.entries.size,
      cachedFiles: Array.from(this.entries.keys()).map((u) => u.split("?")[0].split("/").pop()),
      inflightCount: this.inflight.size,
      totalMB: Number((this.totalBytes / 1024 / 1024).toFixed(2)),
      hits: this.hits,
      misses: this.misses,
    };
  }
}

export class WebAudioHelper {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.decoding = new Map();
    this.muted = false;
    this.volume = 1.0;
    this.loopSource = null;
    this.loopGain = null;
    this.loopUrl = "";
    this.oneShotSource = null;
    this.homeSource = null;
    this.homeGain = null;
    this.homeLevel = 1;
    this.homeOffset = 0;
    this.homeLoading = null;
    this.voyageActive = new Map(); // slotKey -> { source, gain, start, end }
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch (_) {}
  }

  async loadBuffer(url) {
    if (!url) return null;
    if (this.buffers.has(url)) return this.buffers.get(url);
    if (this.decoding.has(url)) return this.decoding.get(url);
    const p = (async () => {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return null;
        const resp = await fetch(url);
        if (!resp.ok) return null;
        const arr = await resp.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.buffers.set(url, decoded);
        return decoded;
      } catch (_) {
        return null;
      } finally {
        this.decoding.delete(url);
      }
    })();
    this.decoding.set(url, p);
    return p;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    const g = this.muted ? 0 : this.volume;
    const now = this.ctx ? this.ctx.currentTime : 0;
    if (this.loopGain && this.ctx) this.loopGain.gain.setTargetAtTime(g, now, 0.02);
    if (this.homeGain && this.ctx) this.homeGain.gain.setTargetAtTime(g * this.homeLevel, now, 0.03);
    for (const item of this.voyageActive.values()) {
      if (item.gain && this.ctx) item.gain.gain.setTargetAtTime(g, now, 0.02);
    }
  }

  // The authorized AAC already carries the score's -8.2 dB gain and a 400 ms
  // tail fade. Blend in the native repeat point once per decoded buffer.
  prepareHomeLoop(buf) {
    const rate = buf.sampleRate;
    const end = Math.min(buf.length, Math.round(152.528 * rate));
    const from = Math.round(15.642857142857142 * rate);
    const fade = Math.round(0.4 * rate);
    if (end < from + 2 * fade) return [0, buf.duration];
    if (this.homeBuffer !== buf) {
      for (let n = 0; n < buf.numberOfChannels; n++) {
        const samples = buf.getChannelData(n);
        for (let i = 0; i < fade; i++) {
          samples[end - fade + i] += samples[from + i] * (i / fade);
        }
      }
      this.homeBuffer = buf;
    }
    return [(from + fade) / rate, end / rate];
  }

  get homeAudible() {
    return Boolean(this.homeSource && this.ctx?.state === "running" && !this.muted && this.homeLevel > 0);
  }

  setHomeLevel(level) {
    this.homeLevel = level;
    if (this.homeGain) {
      this.homeGain.gain.setTargetAtTime(this.muted ? 0 : level * this.volume, this.ctx.currentTime, 0.03);
    }
  }

  async startHomeBgm(url) {
    if (this.muted || !this.homeLevel || document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    // A gesture still needs to resume a suspended context while decoding.
    if (ctx.state === "interrupted") ctx.resume().catch(() => {});
    if (this.homeSource || this.homeLoading) return;
    const token = this.homeLoading = {};
    const buf = await this.loadBuffer(url);
    if (this.homeLoading !== token) return;
    this.homeLoading = null;
    if (!buf || document.hidden || this.muted || !this.homeLevel) return;
    const src = ctx.createBufferSource();
    [src.loopStart, src.loopEnd] = this.prepareHomeLoop(buf);
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(this.volume * this.homeLevel, ctx.currentTime + 0.32);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => { src.disconnect(); gain.disconnect(); };
    this.homeStart = ctx.currentTime - this.homeOffset;
    src.start(0, this.homeOffset);
    this.homeSource = src;
    this.homeGain = gain;
  }

  stopHomeBgm(remember = false) {
    this.homeLoading = null;
    const src = this.homeSource;
    if (!remember) this.homeOffset = 0;
    if (!src) return;
    if (remember) {
      const elapsed = Math.max(0, this.ctx.currentTime - this.homeStart);
      this.homeOffset = elapsed < src.loopEnd ? elapsed :
        src.loopStart + (elapsed - src.loopStart) % (src.loopEnd - src.loopStart);
    }
    src.stop();
    src.disconnect();
    this.homeGain.disconnect();
    this.homeSource = this.homeGain = null;
  }

  async startLoop(url) {
    if (!url) return;
    if (this.loopUrl === url && this.loopSource) return;
    this.stopLoop();
    this.loopUrl = url;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const buf = await this.loadBuffer(url);
    if (!buf || this.loopUrl !== url) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : this.volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    try {
      src.start(0);
      this.loopSource = src;
      this.loopGain = gain;
    } catch (_) {}
  }

  stopLoop() {
    this.loopUrl = "";
    if (this.loopSource) {
      try { this.loopSource.stop(); } catch (_) {}
      this.loopSource = null;
    }
    this.loopGain = null;
  }

  async playOneShot(url, delaySec = 0) {
    this.stopOneShot();
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return false;
    const buf = await this.loadBuffer(url);
    if (!buf) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : this.volume;
    src.connect(gain);
    gain.connect(ctx.destination);
    try {
      src.start(ctx.currentTime + Math.max(0, delaySec));
      this.oneShotSource = src;
      return true;
    } catch (_) {
      return false;
    }
  }

  stopOneShot() {
    if (this.oneShotSource) {
      try { this.oneShotSource.stop(); } catch (_) {}
      this.oneShotSource = null;
    }
  }

  /**
   * Synchronize conditional audio cues during Voyage OST without interrupting music.
   */
  syncVoyageAudio(cues, mediaTime, playing) {
    if (!playing) {
      this.stopVoyageAudio();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    for (const cue of cues) {
      const key = `${cue.slot}:${cue.file}`;
      const inRange = mediaTime >= cue.start && mediaTime < cue.end - 0.03;
      const active = this.voyageActive.get(key);
      if (inRange && !active) {
        const buf = this.buffers.get(mediaUrl(cue.file));
        if (!buf) continue;
        const offset = Math.max(0, mediaTime - cue.start);
        const rem = Math.min(buf.duration - offset, cue.end - mediaTime);
        if (rem <= 0.02) continue;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const gain = ctx.createGain();
        gain.gain.value = this.muted ? 0 : this.volume;
        src.connect(gain);
        gain.connect(ctx.destination);
        try {
          src.start(0, offset, rem);
          this.voyageActive.set(key, { source: src, gain, startedAtMedia: mediaTime, startedAtCtx: ctx.currentTime });
          // Retain the cue until its media window closes. An earlier audio
          // clock finish must not restart the last syllable on the next tick.
        } catch (_) {}
      } else if (!inRange && active) {
        try { active.source.stop(); } catch (_) {}
        this.voyageActive.delete(key);
      } else if (inRange && active) {
        // Check drift > 120ms (e.g. after user scrubbed Voyage)
        const expectedMedia = active.startedAtMedia + (ctx.currentTime - active.startedAtCtx);
        if (Math.abs(expectedMedia - mediaTime) > 0.14) {
          try { active.source.stop(); } catch (_) {}
          this.voyageActive.delete(key);
        }
      }
    }
  }

  stopVoyageAudio() {
    for (const item of this.voyageActive.values()) {
      try { item.source.stop(); } catch (_) {}
    }
    this.voyageActive.clear();
  }
}

export class MediaEngine {
  constructor({ videoA, videoB, videoOverlay, holdCanvas, bufferEl }) {
    this.slots = [videoA, videoB];
    this.activeIdx = 0;
    this.overlay = videoOverlay;
    this.spareOverlay = videoOverlay.cloneNode(false);
    this.spareOverlay.removeAttribute("id");
    this.spareOverlay.muted = true;
    // Attach the spare only on paths with consecutive memories.
    this.spareFile = "";
    this.holdCanvas = holdCanvas;
    this.bufferEl = bufferEl;
    this.preloader = new BlobPreloader(defaultBlobBudgetBytes(), 3);
    this.audio = new WebAudioHelper();

    this.epoch = 0;
    this.transitioning = false;
    this.muted = false;
    this.rate = 1.0;
    this.currentFile = "";
    this.standbyFile = "";
    this.standbyStart = 0;
    this.standbyReady = false;
    this.onEnded = null;
    this.overlayFile = "";
    this.overlayActive = false;
    this.memoryWait = 0;
    this._bufTimer = null;
    this._unlocked = false;

    this.slots.forEach((v, idx) => {
      v.addEventListener("ended", () => {
        if (idx !== this.activeIdx) return;
        if (this.onEnded) this.onEnded(this.epoch);
      });
      v.addEventListener("waiting", () => {
        if (idx !== this.activeIdx || v.paused) return;
        clearTimeout(this._bufTimer);
        this._bufTimer = setTimeout(() => {
          if (idx === this.activeIdx && v.readyState < 3 && !v.paused) {
            this.bufferEl.classList.remove("is-hidden");
          }
        }, 420);
      });
      const clearBuf = () => {
        if (idx !== this.activeIdx) return;
        clearTimeout(this._bufTimer);
        this.bufferEl.classList.add("is-hidden");
      };
      v.addEventListener("playing", clearBuf);
      v.addEventListener("canplay", clearBuf);
      v.addEventListener("pause", clearBuf);
    });
  }

  get video() {
    return this.slots[this.activeIdx];
  }

  get standby() {
    return this.slots[1 - this.activeIdx];
  }

  get now() {
    const t = this.video.currentTime;
    return Number.isFinite(t) ? t : 0;
  }

  get duration() {
    const d = this.video.duration;
    return Number.isFinite(d) && d > 0 ? d : 0;
  }

  get paused() {
    return this.video.paused;
  }

  unlockFromGesture() {
    this.audio.unlock();
    if (this._unlocked) return;
    this._unlocked = true;
    for (const v of this.slots) {
      try {
        const wasMuted = v.muted;
        v.muted = false;
        const p = v.play();
        v.pause();
        if (p && p.catch) p.catch(() => {});
        v.muted = wasMuted;
      } catch (_) {}
    }
    try {
      this.overlay.muted = true;
      const p = this.overlay.play();
      this.overlay.pause();
      if (p && p.catch) p.catch(() => {});
    } catch (_) {}
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.video.muted = this.muted;
    this.audio.setMuted(this.muted);
  }

  setRate(rate) {
    this.rate = rate;
    this.video.playbackRate = rate;
    this.video.defaultPlaybackRate = rate;
  }

  holdCurrentFrame(v = this.video) {
    if (v.readyState >= 2 && v.videoWidth > 0) {
      this.holdCanvas.width = v.videoWidth;
      this.holdCanvas.height = v.videoHeight;
      this.holdCanvas.getContext("2d").drawImage(v, 0, 0, v.videoWidth, v.videoHeight);
      this.holdCanvas.classList.remove("is-hidden");
    }
  }

  clearHold() {
    this.holdCanvas.classList.add("is-hidden");
  }

  /**
   * Pre-mount a deterministic next video into the hidden standby slot B so cut is instant (0ms).
   */
  warmStandby(file, start = 0) {
    if (!file || (this.standbyFile === file && Math.abs(this.standbyStart - start) < 0.05 && this.standbyReady)) {
      return;
    }
    const url = mediaUrl(file);
    const { src } = this.preloader.has(url) ? { src: this.preloader.entries.get(url).blobUrl } : { src: url };
    const sb = this.standby;
    this.standbyFile = file;
    this.standbyStart = start;
    this.standbyReady = false;
    sb.pause();
    sb.muted = true;
    sb.loop = false;
    sb.src = src;
    sb.load();
    const onMeta = () => {
      if (this.standbyFile !== file) return;
      if (start > 0.02) {
        try { sb.currentTime = start; } catch (_) {}
      }
      const markReady = () => {
        if (this.standbyFile === file) this.standbyReady = true;
      };
      if (sb.readyState >= 3) markReady();
      else sb.addEventListener("canplay", markReady, { once: true });
    };
    sb.addEventListener("loadedmetadata", onMeta, { once: true });
  }

  /**
   * Atomic transition to target file with monotonic epoch guard, double-buffer swap, and Blob pool hit.
   */
  async loadAndPlay(file, { start = 0, loop = false, muted = false, rate = 1.0, holdFrame = true, autoPlay = true } = {}) {
    this.epoch += 1;
    const myEpoch = this.epoch;
    this.transitioning = true;
    this.hideOverlay(true);
    this.audio.stopVoyageAudio();
    clearTimeout(this._bufTimer);
    this.bufferEl.classList.add("is-hidden");

    const prevVideo = this.video;
    if (holdFrame && this.currentFile) {
      this.holdCurrentFrame();
    } else {
      this.clearHold();
    }

    const url = mediaUrl(file);
    // On a slow first visit Start may be enabled before the first frame.
    // Reuse the matching Range request instead of restarting it at byte zero.
    const sb = this.standby;
    const pendingOpening = !this.currentFile && start === 0 && this.standbyStart === 0 &&
      !sb.error && sb.networkState === sb.NETWORK_LOADING && !this.preloader.has(url) &&
      sb.src === new URL(url, document.baseURI).href;
    const useStandbyHit = this.standbyFile === file && Math.abs(this.standbyStart - start) < 0.05 &&
      (sb.readyState >= 2 || pendingOpening);

    // Always load incoming into standby slot (layout-visible at z-index 1 behind active slot at z-index 2!)
    const nextIdx = 1 - this.activeIdx;
    const nextVideo = this.slots[nextIdx];

    if (useStandbyHit) {
      if (this.preloader.has(url)) this.preloader.resolve(url);
      this.standbyFile = "";
      this.standbyReady = false;
    } else {
      this.standbyFile = "";
      this.standbyReady = false;
      const { src } = this.preloader.resolve(url);
      nextVideo.pause();
      nextVideo.src = src;
      nextVideo.load();
      await this._waitForSeekReady(nextVideo, start, myEpoch);
      if (myEpoch !== this.epoch) return false;
    }

    if (myEpoch !== this.epoch) return false;

    nextVideo.loop = Boolean(loop);
    nextVideo.muted = Boolean(muted || this.muted);
    nextVideo.playbackRate = rate;
    nextVideo.defaultPlaybackRate = rate;
    nextVideo.style.transform = "";
    nextVideo.style.transformOrigin = "center center";

    // Start decoding/playing incoming video UNDERNEATH prevVideo before revealing it!
    if (autoPlay) {
      try {
        await nextVideo.play();
      } catch (_) {
        if (!nextVideo.muted) {
          nextVideo.muted = true;
          try { await nextVideo.play(); } catch (_) {}
        }
      }
      if (myEpoch !== this.epoch) return false;
      // Wait for real decoded video frame via requestVideoFrameCallback (with fast 180ms fallback)
      await this._waitForPaintedFrame(nextVideo, myEpoch);
      if (myEpoch !== this.epoch) return false;
    }

    // Atomic zero-black-flash layer swap: promote nextVideo above prevVideo, then pause prevVideo!
    nextVideo.classList.remove("is-standby", "is-hidden");
    nextVideo.classList.add("is-active");
    prevVideo.classList.remove("is-active");
    prevVideo.classList.add("is-standby");
    prevVideo.pause();
    // The outgoing slot may have started buffering while the next frame was loading.
    // Its queued pause event will no longer own the indicator after the swap.
    clearTimeout(this._bufTimer);
    this.bufferEl.classList.add("is-hidden");
    this.activeIdx = nextIdx;
    this.currentFile = file;
    this.rate = rate;
    this.transitioning = false;

    requestAnimationFrame(() => {
      if (myEpoch === this.epoch) this.clearHold();
    });
    return true;
  }

  _waitForPaintedFrame(v, myEpoch) {
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        resolve();
      };
      const fallback = setTimeout(finish, 180);
      if (typeof v.requestVideoFrameCallback === "function") {
        try {
          v.requestVideoFrameCallback(() => {
            if (myEpoch !== this.epoch) return finish();
            clearTimeout(fallback);
            finish();
          });
          return;
        } catch (_) {}
      }
      requestAnimationFrame(() => {
        clearTimeout(fallback);
        finish();
      });
    });
  }

  _waitForSeekReady(v, start, myEpoch) {
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const safety = setTimeout(done, 2500);
      const finish = () => {
        clearTimeout(safety);
        done();
      };

      const doSeek = () => {
        if (myEpoch !== this.epoch) return finish();
        const clamped = Math.max(0, Math.min(start, Number.isFinite(v.duration) ? Math.max(0, v.duration - 0.04) : start));
        if (Math.abs(v.currentTime - clamped) < 0.01) {
          if (v.readyState >= 2) return finish();
          v.addEventListener("loadeddata", finish, { once: true });
          v.addEventListener("canplay", finish, { once: true });
          setTimeout(finish, 450);
          return;
        }
        v.addEventListener("seeked", finish, { once: true });
        try { v.currentTime = clamped; } catch (_) { finish(); }
        setTimeout(finish, 1200);
      };

      if (v.readyState >= 1) doSeek();
      else {
        v.addEventListener("loadedmetadata", doSeek, { once: true });
        v.addEventListener("error", finish, { once: true });
      }
    });
  }

  seekTo(targetSec, plan) {
    const v = this.video;
    if (!Number.isFinite(v.duration) || v.duration <= 0) return;
    const clamped = Math.max(0, Math.min(targetSec, Math.max(0, v.duration - 0.05)));
    try {
      // Keep the *visible* frame across a seek into a conditional cut. The
      // main video alone can show the opposite answer while the layer loads.
      if (plan?.videoOverlays.some(s => clamped >= s.start && clamped < s.end)) {
        this.waitForMemory(true);
      }
      v.currentTime = clamped;
    } catch (_) {}
  }

  pause() {
    this.video.pause();
    this.overlay.pause();
    this.audio.stopVoyageAudio();
  }

  async resume() {
    if (this.memoryWait) return;
    this.video.muted = this.muted;
    this.video.playbackRate = this.rate;
    try {
      await this.video.play();
    } catch (_) {}
  }

  // Keep the two film players and the master soundtrack untouched. Only
  // the adjacent memory needs a second decoder, ready before the cut.
  mountMemory(video, file) {
    const { src } = this.preloader.resolve(mediaUrl(file));
    video.muted = true;
    video.src = src;
    video.load();
  }

  waitForMemory(safeFrame) {
    if (!this.memoryWait) {
      this.memoryWait = performance.now();
      this.memoryRetry = this.memoryWait;
      const shown = this.overlayActive ? this.overlay : this.video;
      if (safeFrame && shown.readyState >= 2) {
        this.holdCurrentFrame(shown);
      } else {
        // A cold seek may have no decoded frame from before the cut.
        const c = this.holdCanvas;
        c.width = 16; c.height = 9;
        c.getContext("2d").fillRect(0, 0, c.width, c.height);
        c.classList.remove("is-hidden");
      }
      this.pause();
    }
    // Back off if a transient media request failed. The HUD remains usable
    // for a new seek, pause, storyline or home while the clock is held.
    if (this.overlay.error && performance.now() - this.memoryRetry >= 3000) {
      this.memoryRetry = performance.now();
      this.mountMemory(this.overlay, this.overlayFile);
    }
    if (performance.now() - this.memoryWait > 150) this.bufferEl.classList.remove("is-hidden");
  }

  finishMemoryWait(resume) {
    if (!this.memoryWait) return;
    this.memoryWait = 0;
    this.clearHold();
    this.bufferEl.classList.add("is-hidden");
    if (resume) this.resume();
  }

  syncVoyageOverlay(plan, t, playing, resume) {
    this.paintMemory(plan, t, playing);
    const slot = plan.videoOverlays.find(s => t >= s.start - 0.065 && t < s.end);
    const before = slot && t < slot.start;
    if (slot && (before ? this.overlay.readyState < 2 : !this.overlayActive || (this.memoryWait && this.overlay.seeking))) {
      this.waitForMemory(before);
    } else {
      this.finishMemoryWait(resume);
    }
  }

  paintMemory(plan, t, playing) {
    const slots = plan?.videoOverlays || [];
    const i = slots.findIndex(s => t >= s.start - 2.5 && t < s.end);
    if (i < 0) return this.hideOverlay();
    const slot = slots[i];
    if (this.overlayFile !== slot.file) {
      this.hideOverlay();
      if (this.spareFile === slot.file) {
        [this.overlay, this.spareOverlay] = [this.spareOverlay, this.overlay];
        this.spareFile = this.overlayFile;
      } else {
        this.mountMemory(this.overlay, slot.file);
      }
      this.overlayFile = slot.file;
    }

    const next = slots[i + 1];
    if (next && next.start === slot.end && next.start - t <= 2.5) {
      if (this.spareFile !== next.file) {
        if (!this.spareOverlay.isConnected) this.overlay.after(this.spareOverlay);
        this.mountMemory(this.spareOverlay, next.file);
        this.spareFile = next.file;
      } else if (this.spareOverlay.readyState && this.spareOverlay.currentTime > 0.01 && !this.spareOverlay.seeking) {
        this.spareOverlay.currentTime = 0;
      }
    }

    const v = this.overlay;
    if (!v.readyState && !v.src.startsWith("blob:") && this.preloader.has(mediaUrl(slot.file))) {
      // A Range request can lag behind the completed whole-file prefetch.
      this.mountMemory(v, slot.file);
    }
    if (t < slot.start) {
      this.hideOverlay();
      if (v.readyState && !v.seeking && v.currentTime > 0.01) v.currentTime = 0;
      return;
    }
    if (v.seeking || !v.readyState) return;
    const target = t - slot.start;
    if (Math.abs(v.currentTime - target) > (playing ? 0.1 : 1 / 24)) {
      v.currentTime = target;
      return;
    }
    if (v.readyState < 2) return;
    // A play() on a finished video restarts it. Hold its last frame until
    // the master crosses the cut, even when the two clocks differ slightly.
    if (playing && v.paused && !v.ended) v.play().catch(() => {});
    if (!playing && !v.paused) v.pause();
    if (!this.overlayActive) {
      this.overlayActive = true;
      v.classList.remove("is-hidden");
    }
  }

  hideOverlay(release = false) {
    if (release) this.finishMemoryWait(false);
    if (!this.overlay.paused) this.overlay.pause();
    if (this.overlayActive) this.overlay.classList.add("is-hidden");
    this.overlayActive = false;
    if (release && this.spareFile) {
      this.spareOverlay.removeAttribute("src");
      this.spareOverlay.load();
      this.spareFile = "";
    }
  }
}
