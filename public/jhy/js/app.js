/**
 * 《镜花缘 · 序章》主控逻辑
 */

import {
  NODES,
  QUESTIONS,
  BE_SPECS,
  computePrologueSettlement,
  getVoyagePlan,
  applyManifestOffsets,
} from "./story.js?v=title31";
import { MediaEngine, assetUrl, mediaUrl } from "./media.js?v=cold25";
import { UIController } from "./ui.js?v=title31";

const SOUND_KEY = "jhy_prologue_sound";
const SAVE_KEY = "jhy_prologue_v2_save";

function findLine(rows, t) {
  if (!rows || !rows.length || !Number.isFinite(t)) return null;
  let lo = 0;
  let hi = rows.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (rows[m][0] <= t) lo = m + 1;
    else hi = m;
  }
  if (lo > 0 && t < rows[lo - 1][1]) return rows[lo - 1];
  return null;
}

function evalLyric(rows, t) {
  const row = findLine(rows, t);
  if (!row) return null;
  const [start, end, text] = row;
  const span = Math.max(0.1, end - start);
  const inDur = Math.min(0.45, Math.max(0.05, span * 0.45));
  const outDur = Math.min(0.55, Math.max(0.05, span * 0.45));
  const inP = Math.min(1, Math.max(0, (t - start) / inDur));
  const outP = Math.min(1, Math.max(0, (end - t) / outDur));
  const smoothIn = inP * inP * (3 - 2 * inP);
  const smoothOut = outP * outP * (3 - 2 * outP);
  const fade = Math.min(smoothIn, smoothOut);
  const dy = inP < 1 ? 6 * (1 - smoothIn) : outP < 1 ? -4 * (1 - smoothOut) : 0;
  return { text, fade, dy };
}

class PrologueApp {
  constructor() {
    this.els = {
      stage: document.getElementById("stage"),
      filmBox: document.getElementById("film-box"),
      videoA: document.getElementById("video-a"),
      videoB: document.getElementById("video-b"),
      videoOverlay: document.getElementById("video-overlay"),
      holdCanvas: document.getElementById("hold-canvas"),
      homeBackdrop: document.getElementById("home-backdrop"),
      homeVideo: document.getElementById("home-video"),
      intertitleLayer: document.getElementById("intertitle-layer"),
      lyricLayer: document.getElementById("lyric-layer"),
      lyricText: document.getElementById("lyric-text"),
      subtitleLayer: document.getElementById("subtitle-layer"),
      subtitleText: document.getElementById("subtitle-text"),
      badgeLayer: document.getElementById("badge-layer"),
      qteLayer: document.getElementById("qte-layer"),
      choiceLayer: document.getElementById("choice-layer"),
      hudLayer: document.getElementById("hud-layer"),
      homeLayer: document.getElementById("home-layer"),
      endingLayer: document.getElementById("ending-layer"),
      storylineLayer: document.getElementById("storyline-layer"),
      bufferEl: document.getElementById("buffer-indicator"),
      toastBar: document.getElementById("toast-bar"),
    };

    this.media = new MediaEngine({
      videoA: this.els.videoA,
      videoB: this.els.videoB,
      videoOverlay: this.els.videoOverlay,
      holdCanvas: this.els.holdCanvas,
      bufferEl: this.els.bufferEl,
    });

    this.ui = new UIController(this.els, {
      onStart: () => this.handleStart(),
      onRestart: () => this.startNewRun(),
      onOpenStoryline: () => this.openStoryline(),
      onToggleMute: () => this.toggleMute(),
      onHomeVolume: (level) => this.changeHomeLevel(level),
      onTogglePlay: () => this.togglePlay(),
      onSetSpeed: (sp) => this.setSpeed(sp),
      onSeekRatio: (r, scrubbing) => this.seekByRatio(r, scrubbing),
      onGoHome: () => this.goHome(),
    });

    this.subtitles = {};
    this.lyrics = [];
    this.manifest = null;

    this.screen = "home"; // home | playing | ending
    this.nodeId = "";
    this.answers = {};
    this.selectedRate = 1.0;
    this.muted = false;
    this.paused = false;
    this.storylineOpen = false;
    this.wasPausedBeforeModal = false;

    this.activeChoice = null; // question object
    this.choiceStartUptime = 0;
    this.penPausedAt = null;
    this.gateLoopCount = 0;
    this.inWaitLoop = false;

    this.activeQTE = null; // { type, startedAt, duration, uiHandle, completed, ... }
    this.qteDoneForNode = false;
    this.wallHolding = false;
    this.wallTouchStart = null;
    this.wallReleasedProgress = 0;
    this.wallReleaseAt = 0;

    this.voyagePlan = null;
    this.bootReady = false;
    this.intertitleTimer = null;

    this.loadSaved();
    try {
      const prefs = JSON.parse(localStorage.getItem(SOUND_KEY));
      this.muted = prefs?.muted === true;
      if (Number.isFinite(prefs?.level) && prefs.level >= 0 && prefs.level <= 1) this.media.audio.setHomeLevel(prefs.level);
    } catch (_) {}
    this.media.setMuted(this.muted);
    this.bindEvents();
    this.resizeStage();
    this.exposeInspectionSnapshot();
  }

  async boot() {
    this.bootFailed = false;
    this.ui.renderHome({ hasProgress: Boolean(this.savedState), muted: this.muted, ready: false });

    // Start ambient home video cleanly
    this.els.homeVideo.addEventListener("playing", () => this.els.homeVideo.classList.add("is-live"), { once: true });
    this.syncHome();

    // Retry only the missing sheet, once. A rejected startup promise used
    // to leave the Start button disabled for the lifetime of the page.
    const loadSheet = (url) => {
      const read = async (cache) => {
        const response = await fetch(url, { cache });
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.json();
      };
      return read("default").catch(() => read("reload"));
    };
    let sheets;
    try {
      sheets = await Promise.all([
        loadSheet(assetUrl("data/subtitles.json")),
        loadSheet(assetUrl("data/lyrics.json")),
        loadSheet(assetUrl("data/manifest.json")),
      ]);
    } catch {
      this.bootFailed = true;
      if (this.storylineOpen || this.screen !== "home") {
        this.storylineOpen = false;
        this.goHome();
      }
      const start = this.els.homeLayer.querySelector('[data-act="start"]');
      start.disabled = false;
      start.textContent = "重新载入";
      return;
    }
    const [subs, lyr, mani] = sheets;
    this.subtitles = subs;
    this.lyrics = lyr.voyage || [];
    this.manifest = mani;
    applyManifestOffsets(mani);

    // An early storyline choice already owns the video slots and prefetch list.
    // Re-warming here would cancel the in-flight scene and request it again.
    if (this.screen === "home") {
      const firstNode = this.savedState?.nodeId && NODES[this.savedState.nodeId] ? this.savedState.nodeId : "s01_act1_open";
      const firstFile = NODES[firstNode].file;
      this.media.preloader.setPinned([mediaUrl(firstFile)]);
      this.media.preloader.prefetch([mediaUrl(firstFile)], true);
      // Warm standby slot via Range 206 for fast startup while Blob finishes in background
      this.media.warmStandby(firstFile, 0);
      await Promise.race([
        this.media.preloader.ensure(mediaUrl(firstFile)),
        new Promise((resolve) => {
          const check = () => {
            if (this.media.standbyReady || this.media.preloader.has(mediaUrl(firstFile)) ||
                this.screen !== "home" || this.bootReady) return resolve();
            setTimeout(check, 60);
          };
          check();
          setTimeout(resolve, 2500);
        }),
      ]);
    }

    this.bootReady = true;
    if (this.screen === "home") {
      const start = this.els.homeLayer.querySelector('[data-act="start"]');
      start.disabled = false;
      start.textContent = this.savedState ? "继续入戏" : "入席";
      this.updateSoundButton();
    }

    this.media.onEnded = (epoch) => this.handleMediaEnded(epoch);
    this.tick();
  }

  loadSaved() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.nodeId && NODES[parsed.nodeId]) {
          this.savedState = parsed;
          this.answers = { ...(parsed.answers || {}) };
        }
      }
    } catch (_) {}
  }

  persistProgress(nodeId) {
    if (!nodeId || !NODES[nodeId]) return;
    this.savedState = { nodeId, answers: { ...this.answers }, updatedAt: Date.now() };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.savedState));
    } catch (_) {}
  }

  bindEvents() {
    this.stillHome = matchMedia("(prefers-reduced-motion: reduce)");
    this.stillHome.addEventListener("change", () => this.syncHome());
    document.addEventListener("visibilitychange", () => this.syncHome());
    document.addEventListener("freeze", () => { this.frozen = true; this.syncHome(); });
    document.addEventListener("resume", () => { this.frozen = false; this.syncHome(); });
    document.addEventListener("WeixinJSBridgeReady", () => this.syncHome());
    window.addEventListener("pagehide", () => { this.pageHidden = true; this.syncHome(); });
    window.addEventListener("pageshow", () => { this.pageHidden = false; this.syncHome(); });
    const syncPen = () => this.syncPenClock();
    for (const type of ["visibilitychange", "freeze", "resume"]) document.addEventListener(type, syncPen);
    for (const type of ["pagehide", "pageshow"]) window.addEventListener(type, syncPen);
    for (const v of this.media.slots) {
      v.addEventListener("pause", syncPen);
      v.addEventListener("play", syncPen);
    }
    const unlockHome = (event) => {
      if (this.screen !== "home" || this.muted || this.media.audio.homeAudible) return;
      if (event.target.closest?.('[data-act="sound"],[data-act="start"],[data-act="restart"],[data-jump-card],[data-jump-opt]')) return;
      this.syncHome();
    };
    for (const event of ["pointerup", "click", "keydown"]) {
      document.addEventListener(event, unlockHome, true);
    }

    window.addEventListener("resize", () => this.resizeStage());

    this.els.filmBox.addEventListener("pointermove", () => {
      if (this.screen === "playing" && !this.storylineOpen) {
        this.ui.wakeHUD(this.paused);
      }
    });

    this.els.filmBox.addEventListener("click", (e) => {
      if (this.screen !== "playing" || this.storylineOpen) return;
      if (e.target.closest("button, .choice-layer, .qte-layer, .hud-bottom, .hud-top-right, .storyline-layer, .ending-layer")) {
        return;
      }
      if (this.activeChoice || this.activeQTE) return;
      this.ui.wakeHUD(this.paused);
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.storylineOpen) {
        this.closeStoryline();
        return;
      }
      if (this.screen !== "playing" || this.storylineOpen) return;

      if (this.activeQTE) {
        if (this.activeQTE.type === "jade" && (e.code === "Space" || e.key === "Enter")) {
          e.preventDefault();
          this.completePauseQTE(true);
        } else if (this.activeQTE.type === "latch" && (e.key === "ArrowRight" || e.code === "Space")) {
          e.preventDefault();
          this.activeQTE.uiHandle?.triggerComplete?.();
        } else if (this.activeQTE.type === "wall" && e.code === "Space") {
          e.preventDefault();
          this.setWallHold(true);
        }
        return;
      }

      if (this.activeChoice) {
        if (e.repeat && ["1", "2", "3", "Enter", " "].includes(e.key)) { e.preventDefault(); return; }
        const buttons = [...this.els.choiceLayer.querySelectorAll(".choice-btn")];
        const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (dir && buttons.length) {
          e.preventDefault();
          const current = buttons.indexOf(document.activeElement);
          const index = current < 0 ? (dir > 0 ? 0 : buttons.length - 1) : (current + dir + buttons.length) % buttons.length;
          buttons[index].focus({ preventScroll: true });
          return;
        }
        const idx = ["1", "2", "3"].indexOf(e.key);
        if (idx >= 0 && idx < this.activeChoice.options.length) {
          this.chooseOption(idx);
        }
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        this.togglePlay();
      }
    });

    window.addEventListener("keyup", (e) => {
      if (this.activeQTE?.type === "wall" && e.code === "Space") {
        this.setWallHold(false);
      }
    });
  }

  resizeStage() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let w = vw;
    let h = Math.floor((w * 9) / 16);
    if (h > vh) {
      h = vh;
      w = Math.floor((h * 16) / 9);
    }
    document.documentElement.style.setProperty("--stage-w", `${w}px`);
    document.documentElement.style.setProperty("--stage-h", `${h}px`);
  }

  handleStart() {
    if (this.bootFailed) return this.boot();
    this.media.unlockFromGesture();
    this.media.audio.stopHomeBgm();
    if (this.savedState && NODES[this.savedState.nodeId]) {
      this.answers = { ...(this.savedState.answers || {}) };
      this.enterNode(this.savedState.nodeId, { start: 0, holdFrame: false });
    } else {
      this.startNewRun();
    }
  }

  startNewRun() {
    if (this.bootFailed) return this.boot();
    this.media.unlockFromGesture();
    this.media.audio.stopHomeBgm();
    this.answers = {};
    this.enterNode("s01_act1_open", { start: 0, holdFrame: false });
  }

  goHome() {
    clearTimeout(this.intertitleTimer);
    this.screen = "home";
    this.paused = false;
    this.activeChoice = null;
    this.activeQTE = null;
    this.inWaitLoop = false;
    this.voyagePlan = null;
    this.media.epoch += 1;
    this.media.transitioning = false;
    this.media.pause();
    this.media.hideOverlay(true);
    this.media.audio.stopLoop();
    this.media.audio.stopOneShot();
    this.media.audio.stopVoyageAudio();
    this.ui.clearQTE();
    this.ui.hideChoice();
    this.ui.hideEnding();
    this.ui.hideIntertitle();
    this.ui.closeStoryline();
    this.ui.setSubtitle("");
    this.ui.setLyric(null);
    this.ui.setBadge("");
    this.ui.renderHome({ hasProgress: Boolean(this.savedState), muted: this.muted, ready: this.bootReady });
    this.syncHome();
  }

  saveSound() {
    try {
      localStorage.setItem(SOUND_KEY, JSON.stringify({ muted: this.muted, level: this.media.audio.homeLevel }));
    } catch (_) {}
  }

  updateSoundButton() {
    const audio = this.media.audio;
    this.ui.updateHomeSound(audio.homeAudible, this.muted, audio.homeLevel);
  }

  syncHome() {
    const video = this.els.homeVideo;
    const audio = this.media.audio;
    const home = this.screen === "home";
    const live = home && !document.hidden && !this.pageHidden && !this.frozen;
    if (!live || this.storylineOpen || this.stillHome.matches) {
      video.pause();
    } else if (video.paused) {
      video.play().catch(() => {});
    }
    if (!live || this.muted || !audio.homeLevel) {
      audio.stopHomeBgm(home);
    } else {
      audio.startHomeBgm(mediaUrl("home_bgm.m4a")).then(() => this.updateSoundButton()).catch(() => this.updateSoundButton());
      if (audio.ctx && !this.homeContext) {
        this.homeContext = audio.ctx;
        this.homeContext.addEventListener("statechange", () => this.updateSoundButton());
      }
    }
    this.updateSoundButton();
  }

  changeHomeLevel(level) {
    this.media.audio.setHomeLevel(level);
    if (level > 0 && this.muted) {
      this.muted = false;
      this.media.setMuted(false);
    }
    this.saveSound();
    this.syncHome();
  }

  toggleMute() {
    const home = this.screen === "home";
    // A blocked first visit and a muted preference both need one click to play.
    this.muted = home ? this.media.audio.homeAudible : !this.muted;
    if (home && !this.muted && !this.media.audio.homeLevel) this.media.audio.setHomeLevel(1);
    if (!this.muted) this.media.unlockFromGesture();
    this.media.setMuted(this.muted);
    this.saveSound();
    if (home) this.syncHome();
    else if (this.screen === "playing") this.refreshHUD();
  }

  togglePlay() {
    if (this.screen !== "playing" || this.activeChoice || this.activeQTE) return;
    if (this.paused) {
      this.paused = false;
      this.media.resume();
      this.refreshHUD();
      this.ui.wakeHUD(false);
    } else {
      this.paused = true;
      this.media.pause();
      this.refreshHUD();
      this.ui.wakeHUD(true);
    }
  }

  setSpeed(sp) {
    if (this.isSpeedLocked()) return;
    this.selectedRate = sp;
    this.media.setRate(sp);
    this.refreshHUD();
  }

  isSpeedLocked() {
    const node = NODES[this.nodeId];
    if (!node) return true;
    if (node.forceOneX || this.activeChoice || this.activeQTE || this.inWaitLoop) return true;
    if (this.nodeId === "s02_resist" && this.media.now >= 83.5) return true;
    return false;
  }

  isSeekLocked() {
    const node = NODES[this.nodeId];
    if (!node) return true;
    if (node.unseekable || this.activeChoice || this.activeQTE || this.inWaitLoop) return true;
    if (this.nodeId === "s02_resist" && this.media.now >= 83.5) return true;
    return false;
  }

  seekByRatio(ratio, scrubbing) {
    if (this.isSeekLocked()) return;
    const dur = this.media.duration;
    if (dur <= 0) return;
    const target = ratio * dur;
    this.media.seekTo(target, this.voyagePlan);
    this.ui.updateProgress(target, dur);
    if (!scrubbing && !this.paused && this.media.paused) {
      this.media.resume();
    }
  }

  refreshHUD() {
    if (this.screen !== "playing") return;
    this.ui.renderHUD({
      isChoiceActive: Boolean(this.activeChoice),
      isQTEActive: Boolean(this.activeQTE),
      paused: this.paused,
      muted: this.muted,
      rate: this.isSpeedLocked() ? 1.0 : this.selectedRate,
      speedLocked: this.isSpeedLocked(),
      seekLocked: this.isSeekLocked(),
    });
  }

  async enterNode(nodeId, { start = 0, holdFrame = true, firstEntry = false } = {}) {
    const soupAnswer = NODES[nodeId]?.soupAnswer;
    if (soupAnswer !== undefined) {
      this.answers["S02-Q2c"] = soupAnswer;
      nodeId = "s02_pen";
      start = 0;
    }
    const node = NODES[nodeId];
    if (!node) return;
    clearTimeout(this.intertitleTimer);

    this.screen = "playing";
    this.nodeId = nodeId;
    this.paused = false;
    this.activeChoice = null;
    this.activeQTE = null;
    this.qteDoneForNode = start > (node.qte?.at ?? -1) + 0.5 && node.qte?.type !== "wall";
    this.inWaitLoop = false;
    this.gateLoopCount = 0;
    this.wallHolding = false;
    this.wallTouchStart = null;
    this.wallReleasedProgress = 0;
    this.voyagePlan = null;

    this.els.homeVideo.pause();
    this.ui.hideHome();
    this.ui.hideEnding();
    this.ui.hideIntertitle();
    this.ui.closeStoryline();
    this.ui.clearQTE();
    this.ui.hideChoice();
    this.ui.setSubtitle("");
    this.ui.setLyric(null);
    this.ui.setBadge("");

    this.media.audio.stopHomeBgm();
    this.media.audio.stopLoop();
    this.media.audio.stopOneShot();
    this.media.audio.stopVoyageAudio();

    this.persistProgress(nodeId);

    // Prepare Voyage 6-slot dynamic plan & preload its tiny overlay files
    if (node.isVoyage) {
      this.voyagePlan = getVoyagePlan(this.answers);
      const ovUrls = this.voyagePlan.videoOverlays.map((o) => mediaUrl(o.file));
      this.media.preloader.prefetch(ovUrls, true);
      for (const a of this.voyagePlan.audioOverlays) {
        this.media.audio.loadBuffer(mediaUrl(a.file));
      }
    }

    // Prioritize deterministic next main clip first, then branch options
    const detNext = this.getDeterministicNext(node);
    const detUrl = detNext && NODES[detNext.node] ? mediaUrl(NODES[detNext.node].file) : null;
    const lookTargets = (node.lookahead ? node.lookahead(this.answers) : []).map((id) =>
      id.endsWith(".mp4") || id.endsWith(".m4a") ? mediaUrl(id) : NODES[id] ? mediaUrl(NODES[id].file) : null
    ).filter(Boolean);
    if (node.waitLoop) {
      lookTargets.unshift(mediaUrl(node.waitLoop.file));
      this.media.audio.loadBuffer(mediaUrl(node.waitLoop.audio));
    }
    if (detUrl) {
      const rest = lookTargets.filter((u) => u !== detUrl);
      this.media.preloader.setPinned([mediaUrl(node.file), detUrl, ...rest.slice(0, 3)]);
      this.media.preloader.prefetch([detUrl], true);
      this.media.preloader.prefetch(rest, false);
    } else {
      this.media.preloader.setPinned([mediaUrl(node.file), ...lookTargets.slice(0, 4)]);
      this.media.preloader.prefetch(lookTargets, false);
    }
    if (node.qte?.holdAudio) {
      this.media.audio.loadBuffer(mediaUrl(node.qte.holdAudio));
    }

    const rate = node.forceOneX || (nodeId === "s02_resist" && start >= 83.5) ? 1.0 : this.selectedRate;
    const ok = await this.media.loadAndPlay(node.file, {
      start,
      loop: Boolean(node.loop),
      muted: false,
      rate,
      holdFrame,
      autoPlay: true,
    });
    if (!ok) return;

    // Warm deterministic next clip into standby slot B
    if (detNext && NODES[detNext.node]) {
      this.media.warmStandby(NODES[detNext.node].file, detNext.start || 0);
    }

    // First-entry stomach growl on breadWait
    if (firstEntry && node.firstEntryAudio) {
      this.media.audio.playOneShot(mediaUrl(node.firstEntryAudio.file), node.firstEntryAudio.delaySec || 0);
    }

    if (node.immediateChoice) {
      this.presentChoice(node.immediateChoice);
    } else {
      this.refreshHUD();
      this.ui.wakeHUD(false);
    }
  }

  getDeterministicNext(node) {
    if (!node.next || node.choiceOnEnd || node.choiceAt || node.immediateChoice) return null;
    const dest = node.next(this.answers);
    if (!dest) return null;
    return typeof dest === "string" ? { node: dest, start: 0 } : dest;
  }

  // 写供按玩家看得见题面的真实时间计时，影片循环和倍速不改变期限。
  syncPenClock() {
    if (this.activeChoice?.id !== "S02-Q3") return;
    const now = performance.now() / 1000;
    if (document.hidden || this.pageHidden || this.frozen || this.storylineOpen || this.paused || this.media.paused) {
      this.penPausedAt ??= now;
    } else if (this.penPausedAt !== null) {
      this.choiceStartUptime += now - this.penPausedAt;
      this.penPausedAt = null;
    }
  }

  presentChoice(questionId) {
    if (this.activeChoice?.id === questionId) return;
    const q = QUESTIONS[questionId];
    if (!q) return;
    this.activeChoice = q;
    this.choiceStartUptime = performance.now() / 1000;
    this.media.setRate(1.0);
    this.ui.setSubtitle("");
    this.refreshHUD(); // Removes Pause/Play & bottom playback strip immediately!
    this.ui.wakeHUD(true);
    this.ui.showChoice(q, (idx) => {
      if (this.activeChoice === q) this.chooseOption(idx);
    });
    if (q.id === "S02-Q3") {
      this.choiceStartUptime = performance.now() / 1000;
      this.penPausedAt = null;
      this.syncPenClock();
    }

    // Aggressively prefetch all branch targets right now
    const resolveTarget = (t) => (typeof t === "function" ? t(this.answers) : t);
    const branchFiles = q.options.map((o) => NODES[resolveTarget(o.next)]?.file).filter(Boolean).map(mediaUrl);
    if (q.timeoutNext) {
      const tNode = resolveTarget(q.timeoutNext);
      if (NODES[tNode]) branchFiles.push(mediaUrl(NODES[tNode].file));
    }
    this.media.preloader.prefetch(branchFiles, true);
  }

  chooseOption(idx) {
    const q = this.activeChoice;
    if (!q) return;
    const resolveTarget = (t) => (typeof t === "function" ? t(this.answers) : t);
    let nextNode = null;
    if (idx === q.timeout && q.timeoutNext) {
      this.answers[q.id] = q.timeout;
      nextNode = resolveTarget(q.timeoutNext);
    } else if (q.options[idx]) {
      this.answers[q.id] = idx;
      nextNode = resolveTarget(q.options[idx].next);
    }
    if (!nextNode) return;
    this.ui.flashChoice(idx);
    this.activeChoice = null;
    this.inWaitLoop = false;
    this.ui.hideChoice();
    this.media.audio.stopLoop();
    this.media.audio.stopOneShot();
    this.enterNode(nextNode, { start: 0, holdFrame: true });
  }

  async enterWaitLoop(node) {
    if (this.inWaitLoop || !node.waitLoop) return;
    this.inWaitLoop = true;
    const curEpoch = this.media.epoch;
    await this.media.loadAndPlay(node.waitLoop.file, {
      start: 0,
      loop: true,
      muted: true,
      rate: 1.0,
      holdFrame: true,
      autoPlay: true,
    });
    if (curEpoch !== this.media.epoch && !this.inWaitLoop) return;
    if (node.waitLoop.audio) {
      this.media.audio.startLoop(mediaUrl(node.waitLoop.audio));
    }
  }

  handleMediaEnded(epoch) {
    // 倒计时可能已切到下个节点，旧视频仍在等新片首帧。此时结束的仍是上一段。
    if (epoch !== this.media.epoch || this.media.transitioning || this.screen !== "playing") return;
    const node = NODES[this.nodeId];
    if (!node) return;

    // 1. Timed choice S02-Q1 (s02_gate loops twice = 8s then triggers timeout)
    if (this.nodeId === "s02_gate") {
      this.gateLoopCount += 1;
      if (this.gateLoopCount < (node.loopCount || 2)) {
        this.media.seekTo(0);
        this.media.resume();
        return;
      }
      if (this.activeChoice) {
        this.chooseOption(this.activeChoice.timeout);
      }
      return;
    }

    // 2. PushA choice loop (loops from 7.5s while S02-Q2c is open)
    if (node.loopFrom !== undefined && this.activeChoice) {
      this.media.seekTo(node.loopFrom);
      this.media.resume();
      return;
    }

    // 3. Choice on end (WK -> S01-Q1 + WK_wait loop) or choice already open (G / BF -> wait loop)
    if (node.choiceOnEnd) {
      this.presentChoice(node.choiceOnEnd);
      this.enterWaitLoop(node);
      return;
    }
    if (this.activeChoice && node.waitLoop) {
      this.enterWaitLoop(node);
      return;
    }

    // 4. Intertitle card (CA -> "两个多月后 · 初夏" -> boots)
    if (node.intertitleAfter) {
      const cfg = node.intertitleAfter;
      this.ui.setSubtitle("");
      this.ui.showIntertitle(cfg.text);
      this.intertitleTimer = setTimeout(() => {
        this.ui.hideIntertitle();
        this.enterNode(cfg.next, { start: 0, holdFrame: false });
      }, cfg.duration * 1000);
      return;
    }

    // 5. BE Verdict Ending
    if (node.ending) {
      this.showBE(node.ending);
      return;
    }

    // 6. Prologue Final Settlement (after Voyage OST finishes!)
    if (node.prologueSettlement) {
      this.showSettlement();
      return;
    }

    // 7. Wall hold QTE failed at EOF
    if (this.nodeId === "s02_resist") {
      this.activeQTE = null;
      this.ui.clearQTE();
      this.answers["S02-L1"] = 0;
      this.enterNode("s02_gripF", { start: 0, holdFrame: true });
      return;
    }

    // 8. Normal continuation
    if (node.next) {
      const dest = node.next(this.answers);
      if (typeof dest === "string") {
        this.enterNode(dest, { start: 0, holdFrame: true });
      } else if (dest && dest.node) {
        this.enterNode(dest.node, { start: dest.start || 0, holdFrame: true, firstEntry: Boolean(dest.firstEntry) });
      }
    }
  }

  /* ================= QTE State Handlers ================= */
  startPauseQTE(qte) {
    if (this.activeQTE || this.qteDoneForNode) return;
    this.qteDoneForNode = true;
    this.media.pause();
    this.media.setRate(1.0);

    // Subtle 1.4% push-in during pause QTE
    const v = this.media.video;
    v.style.transformOrigin = qte.type === "jade" ? "56.25% 21.3%" : "40% 55%";
    v.style.transition = `transform ${qte.duration}s linear`;
    requestAnimationFrame(() => {
      v.style.transform = "scale(1.014)";
    });

    if (qte.holdAudio) {
      this.media.audio.startLoop(mediaUrl(qte.holdAudio));
    }

    const uiHandle =
      qte.type === "jade"
        ? this.ui.showJadeQTE((manual) => this.completePauseQTE(manual))
        : this.ui.showLatchQTE((manual) => this.completePauseQTE(manual));

    this.activeQTE = {
      type: qte.type,
      startedAt: performance.now() / 1000,
      duration: qte.duration,
      resumeAt: qte.resumeAt,
      uiHandle,
    };
    this.refreshHUD();
  }

  completePauseQTE(_manual) {
    if (!this.activeQTE) return;
    const qte = this.activeQTE;
    this.activeQTE = null;
    this.ui.clearQTE();
    this.media.audio.stopLoop();

    const v = this.media.video;
    v.style.transition = "transform 0.16s ease-out";
    v.style.transform = "scale(1)";

    if (qte.resumeAt && this.media.now < qte.resumeAt) {
      this.media.seekTo(qte.resumeAt);
    }
    this.media.setRate(this.selectedRate);
    this.media.resume();
    this.refreshHUD();
  }

  startWallQTE(qte) {
    if (this.activeQTE) return;
    this.wallHolding = false;
    this.wallTouchStart = null;
    this.wallReleasedProgress = 0;
    this.wallReleaseAt = this.media.now;
    const uiHandle = this.ui.showWallHoldQTE((down) => this.setWallHold(down));
    this.activeQTE = { type: "wall", qte, uiHandle };
    this.refreshHUD();
  }

  setWallHold(down) {
    if (!this.activeQTE || this.activeQTE.type !== "wall") return;
    const t = this.media.now;
    if (down) {
      if (!this.wallHolding) {
        this.wallHolding = true;
        this.wallTouchStart = t;
      }
    } else if (this.wallHolding) {
      this.wallReleasedProgress = this.getWallProgress(t);
      this.wallReleaseAt = t;
      this.wallHolding = false;
      this.wallTouchStart = null;
    }
  }

  getWallProgress(t) {
    const qte = this.activeQTE?.qte;
    if (!qte) return 0;
    if (this.wallHolding && this.wallTouchStart !== null) {
      return Math.min(1, Math.max(0, (t - this.wallTouchStart) / qte.holdTarget));
    }
    const rest = 1 - Math.min(1, Math.max(0, (t - this.wallReleaseAt) / qte.decayDuration));
    return this.wallReleasedProgress * rest * rest;
  }

  /* ================= Endings & Storyline ================= */
  showBE(title) {
    const spec = BE_SPECS[title];
    if (!spec) return;
    this.screen = "ending";
    this.activeChoice = null;
    this.activeQTE = null;
    this.media.pause();
    this.media.audio.stopLoop();
    this.media.audio.stopOneShot();
    this.ui.showBEVerdict(spec, {
      onRewind: () => {
        this.media.audio.stopOneShot();
        this.enterNode(spec.rewindTarget.node, {
          start: spec.rewindTarget.start || 0,
          holdFrame: false,
          firstEntry: Boolean(spec.rewindTarget.firstEntry),
        });
      },
      onStoryline: () => this.openStoryline(),
      onEcho: (s) => {
        if (s.echoAudio) {
          this.media.audio.playOneShot(mediaUrl(s.echoAudio), 0);
        }
      },
    });
  }

  showSettlement() {
    this.screen = "ending";
    this.voyagePlan = null;
    this.media.pause();
    this.media.hideOverlay(true);
    this.media.audio.stopVoyageAudio();
    const settlement = computePrologueSettlement(this.answers);
    this.ui.showPrologueEnding(settlement, {
      onStoryline: () => this.openStoryline(),
      onReplay: () => this.startNewRun(),
      onHome: () => this.goHome(),
    });
  }

  openStoryline() {
    if (this.bootFailed) return this.boot();
    this.media.unlockFromGesture();
    this.storylineOpen = true;
    this.syncPenClock();
    if (this.screen === "home") this.syncHome();
    this.ui.storyContext = { screen: this.screen, answers: this.answers, time: this.media.now, saved: this.savedState?.nodeId };
    this.wasPausedBeforeModal = this.paused;
    if (this.screen === "playing" && !this.paused) {
      this.media.pause();
    }
    this.ui.openStoryline(
      this.nodeId,
      (jump) => {
        this.storylineOpen = false;
        this.ui.closeStoryline();
        if (!jump.useCurrentAnswers && jump.answers) {
          this.answers = { ...jump.answers };
        }
        this.enterNode(jump.node, { start: jump.start || 0, holdFrame: false });
      },
      () => this.closeStoryline()
    );
  }

  closeStoryline() {
    if (!this.storylineOpen) return;
    this.storylineOpen = false;
    this.ui.closeStoryline();
    if (this.screen === "home") this.syncHome();
    if (this.screen === "playing" && !this.wasPausedBeforeModal && !this.activeQTE?.duration) {
      this.media.resume();
    }
    this.syncPenClock();
  }

  /* ================= Main RAF Loop ================= */
  tick() {
    requestAnimationFrame(() => this.tick());
    if (this.screen !== "playing" || this.storylineOpen || this.media.transitioning) return;

    const node = NODES[this.nodeId];
    if (!node) return;
    const t = this.media.now;
    const dur = this.media.duration;

    // Update progress bar
    if (!this.ui.isScrubbing && !this.inWaitLoop && !this.activeChoice && !this.activeQTE) {
      this.ui.updateProgress(t, dur);
    }

    // 1. Subtitles & Voyage Lyrics
    if (!this.inWaitLoop && !this.activeChoice) {
      const subKey = node.isVoyage ? this.voyagePlan?.subKey : node.subKey;
      const line = subKey ? findLine(this.subtitles[subKey], t) : null;
      this.ui.setSubtitle(line ? line[2] : "");
    } else {
      this.ui.setSubtitle("");
    }

    if (node.isVoyage) {
      const lyr = evalLyric(this.lyrics, t);
      this.ui.setLyric(lyr);
      const advancing = !this.paused && !this.media.paused && !this.ui.isScrubbing &&
        !this.media.video.seeking && this.media.video.readyState >= 3;
      this.media.syncVoyageOverlay(this.voyagePlan, t, advancing, !this.paused && !this.ui.isScrubbing);
      this.media.audio.syncVoyageAudio(this.voyagePlan.audioOverlays, t, advancing && !this.media.memoryWait);
    } else {
      this.ui.setLyric(null);
    }

    // 2. Cui Nameplate & Witness Badge
    if (node.cuiNameplate && !this.activeChoice && t >= node.cuiNameplate.start && t < node.cuiNameplate.end) {
      this.ui.setBadge("cui");
    } else if (node.witnessBadge && t >= node.witnessBadge.start && t < node.witnessBadge.end) {
      this.ui.setBadge("witness");
    } else {
      this.ui.setBadge("");
    }

    // 3. Timed choices: gate and written confession
    if (this.activeChoice && this.activeChoice.limit > 0) {
      if (this.activeChoice.id === "S02-Q3") {
        this.syncPenClock();
        if (this.penPausedAt !== null) return;
      }
      const elapsed = performance.now() / 1000 - this.choiceStartUptime;
      const rem = Math.max(0, this.activeChoice.limit - elapsed);
      this.ui.updateChoiceTimer(rem, this.activeChoice.limit);
      if (rem <= 0) {
        this.chooseOption(this.activeChoice.timeout);
        return;
      }
    }

    // 4. Mid-clip choice trigger (G @ 72.875s, BF @ 24.0s, pushA @ 7.5s, pen @ 0.5s)
    if (node.choiceAt !== undefined && !this.activeChoice && !this.inWaitLoop && t >= node.choiceAt) {
      this.presentChoice(node.choiceId);
    }

    // 5. QTE handling
    if (node.qte) {
      if (node.qte.type === "jade" || node.qte.type === "latch") {
        if (!this.activeQTE && !this.qteDoneForNode && t >= node.qte.at) {
          this.startPauseQTE(node.qte);
        } else if (this.activeQTE) {
          const elapsed = performance.now() / 1000 - this.activeQTE.startedAt;
          const remRatio = 1 - elapsed / this.activeQTE.duration;
          this.activeQTE.uiHandle?.update(remRatio);
          if (remRatio <= 0) {
            this.completePauseQTE(false);
          }
        }
      } else if (node.qte.type === "wall") {
        if (t >= node.qte.lockOneXAt && this.media.rate > 1.01) {
          this.media.setRate(1.0);
          this.refreshHUD();
        }
        if (t >= node.qte.startAt && !this.activeQTE) {
          this.startWallQTE(node.qte);
        }
        if (this.activeQTE && this.activeQTE.type === "wall") {
          const p = this.getWallProgress(t);
          const secLeft = Math.max(0, (dur || node.qte.endAt) - t);
          this.activeQTE.uiHandle.update(p, this.wallHolding, secLeft);
          if (p >= 1) {
            this.activeQTE = null;
            this.ui.clearQTE();
            this.answers["S02-L1"] = 1;
            this.enterNode(node.qteWinNext, { start: 0, holdFrame: true });
          }
        }
      }
    }
  }

  exposeInspectionSnapshot() {
    Object.defineProperty(window, "__JHY_STATE__", {
      configurable: true,
      get: () => ({
        screen: this.screen,
        nodeId: this.nodeId,
        currentFile: this.media.currentFile,
        transitioning: this.media.transitioning,
        currentTime: Number(this.media.now.toFixed(3)),
        duration: Number(this.media.duration.toFixed(3)),
        paused: this.paused,
        rate: this.media.rate,
        answers: { ...this.answers },
        activeChoice: this.activeChoice ? this.activeChoice.id : null,
        activeQTE: this.activeQTE ? this.activeQTE.type : null,
        inWaitLoop: this.inWaitLoop,
        voyagePlan: this.voyagePlan,
        overlayActive: this.media.overlayActive,
        overlayFile: this.media.overlayFile,
        subtitle: this.ui._lastSub,
        lyric: this.ui._lastLyric,
        preloader: this.media.preloader.stats(),
        jumpTo: (nodeId, opts = {}) => {
          if (opts.answers) this.answers = { ...this.answers, ...opts.answers };
          return this.enterNode(nodeId, { start: opts.start || 0, holdFrame: false, firstEntry: Boolean(opts.firstEntry) });
        },
        seek: (sec) => this.media.seekTo(sec, this.voyagePlan),
      }),
    });
  }
}

const app = new PrologueApp();
app.boot();
