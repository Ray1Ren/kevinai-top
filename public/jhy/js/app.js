/**
 * Main Game Controller for 《镜花缘 · 洛城春宴》 Web Edition (1:1 port of Mac 109).
 */
import {
  COLORS,
  blendRect,
  drawCaption,
  drawPrologueFrame,
  drawScrollChoice,
  drawSpark,
  drawTextLine,
  drawTouchPendant,
  fitRect,
  setupHiDPI,
  smoothstep,
} from "./gfx.js";
import { AssetBank, BackdropPlayer, MediaPreloader, VideoTransport, assetUrl } from "./media.js?v=20261221c";
import { Store, defaultOptions, defaultPosition } from "./store.js";
import { FPS, SceneClock, StoryEngine, Timeline, entryKey, frameOf, secondsOf } from "./story.js";
import {
  computeChoiceLayout,
  paintSeekBar,
  paintTimer,
  renderBranchMap,
  renderConfirm,
  renderDetail,
  renderHome,
  renderLibrary,
  renderPrologueOverlay,
  renderSettings,
  renderStageHUD,
} from "./views.js?v=20261221c";

function nowSec() {
  return performance.now() / 1000;
}

class Game {
  constructor() {
    this.stageEl = document.getElementById("stage");
    this.filmBoxEl = document.getElementById("film-box");
    this.hudLayerEl = document.getElementById("hud-layer");
    this.overlayRootEl = document.getElementById("overlay-root");
    this.captionCanvas = document.getElementById("caption-canvas");
    this.fxCanvas = document.getElementById("fx-canvas");
    this.toastEl = document.getElementById("toast-bar");
    this.bootEl = document.getElementById("boot-screen");
    this.bootStatusEl = document.getElementById("boot-status");

    this.main = new VideoTransport(
      document.getElementById("video-main-a"),
      document.getElementById("video-hold"),
      document.getElementById("buffer-indicator")
    );
    this.review = new VideoTransport(document.getElementById("video-review"), null, null);
    this.backdrop = new BackdropPlayer(
      document.getElementById("backdrop-layer"),
      document.getElementById("backdrop-poster"),
      document.getElementById("video-backdrop")
    );
    this.preloader = new MediaPreloader(document.getElementById("preload-pool"));

    this.assets = new AssetBank(() => this.onAssetLoaded());
    this.story = null;
    this.store = null;

    this.stageW = window.innerWidth;
    this.stageH = window.innerHeight;
    this.box = fitRect(0, 0, this.stageW, this.stageH, 16 / 9);
    this.reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Game state matching Playback.swift
    this.position = defaultPosition();
    this.title = true;
    this.catalogOpen = false;
    this.chapterIndex = 0;
    this.sheet = null;
    this.opening = null;
    this.openingUI = null;
    this.settingsCapture = null;
    this.previewDone = false;
    this.previewPaused = false;
    this.heard = null;

    this.flash = null;
    this.flashEnd = 0;
    this.message = "";
    this.messageEnd = 0;
    this.identityEnd = 0;
    this.witnessedUntil = 0;
    this.hud = false;
    this.hudEnd = 0;
    this.guardUntil = 0;
    this.lastSave = 0;
    this.atEnd = false;
    this.toolsOpen = false;
    this.selection = -1;
    this.dateStart = 0;

    // UI live references
    this.choiceID = "";
    this.choiceSince = 0;
    this.choiceButtons = [];
    this.closingChoices = null;
    this.touchID = "";
    this.touchBegan = 0;
    this.hotspotHovered = false;
    this.dismissingSpot = null;
    this.seekBarEl = null;
    this.timerEl = null;
    this.sealBtnEl = null;
    this.holdingSeekBar = false;
    this._lastCaptionKey = "";
    this._rafId = 0;
    this._renderPending = false;
  }

  get currentChapter() {
    return (
      this.story.chapters[this.chapterIndex] || {
        id: "01",
        number: "第一章",
        title: "洛城春宴",
        film: "home-ch01.mp4",
        poster: "poster.webp",
        waits: {},
        waitPosters: {},
      }
    );
  }

  get tabTitles() {
    return {
      path: this.story.text("nav.path", "历程"),
      book: this.story.text("nav.book", "百科"),
      people: this.story.text("nav.people", "人物志"),
      star: this.story.text("nav.star", "收藏"),
      save: this.story.text("nav.save", "存档"),
    };
  }

  get path82() {
    return new Timeline(this.story, this.position);
  }

  get clip() {
    return this.story.media[this.position.node];
  }

  get waiting() {
    return this.path82.currentGate !== null;
  }

  get atInn() {
    const cg = this.path82.currentGate;
    return this.waiting && (cg.loop === null || cg.loop === undefined);
  }

  get currentQuestion() {
    return this.path82.currentGate || this.story.questions[0];
  }

  get pending() {
    return this.path82.action;
  }

  get previewing() {
    return this.sheet && this.sheet.type === "preview";
  }

  get settingNow() {
    return this.sheet && this.sheet.type === "preferences";
  }

  get interactive() {
    return !this.title && !this.position.done && !this.main.failed && !this.sheet && !this.opening;
  }

  get hasChoiceFilm() {
    const cg = this.path82.currentGate;
    if (!cg) return false;
    return Boolean(this.currentChapter.waits && this.currentChapter.waits[cg.id]);
  }

  get playing() {
    return (
      this.interactive &&
      !this.position.paused &&
      !this.atInn &&
      !this.pending &&
      this.main.ready &&
      !this.hasChoiceFilm
    );
  }

  get unreadTabs() {
    const vis = this.story.visible(this.position);
    return new Set(vis.filter((e) => !this.position.read.includes(entryKey(e))).map((e) => e.type));
  }

  get clockScene() {
    if (this.previewing) return new SceneClock(this.sheet.point, this.review.now, this.previewDone);
    return new SceneClock(this.path82);
  }

  async init() {
    try {
      const data = await this.assets.boot();
      this.story = new StoryEngine(data.story, data.words, data.subs, data.chapters, data.plates);
      this.store = new Store(this.story);
      this.position = this.store.db.auto ? this.story.clean(this.store.db.auto) || defaultPosition() : defaultPosition();
      this.applyAudio();

      this.main.ended = () => this.endReached();
      this.main.problem = () => this.render();
      this.review.ended = () => this.finishReview();
      this.review.problem = () => {
        this.say(this.story.text("error.replay", "这段回看暂时无法打开。"));
        this.render();
      };

      this.bindEvents();
      this.updateLayout();
      this.render();

      // Preload first video metadata in background
      this.preloader.warm([assetUrl(this.story.media.main.path)]);

      // Hide boot screen cleanly
      this.bootEl.classList.add("fade-out");
      setTimeout(() => this.bootEl.classList.add("hidden"), 400);

      // Expose read-only inspection handle for verification
      window.__jhyGame = this;

      this.startLoop();
    } catch (err) {
      console.error(err);
      this.bootStatusEl.textContent = "载入春宴资料失败，请刷新重试。";
    }
  }

  onAssetLoaded() {
    if (this._renderPending) return;
    this._renderPending = true;
    requestAnimationFrame(() => {
      this._renderPending = false;
      if (this.story) this.render();
    });
  }

  updateLayout() {
    this.stageW = this.stageEl.clientWidth || window.innerWidth;
    this.stageH = this.stageEl.clientHeight || window.innerHeight;
    this.box = fitRect(0, 0, this.stageW, this.stageH, 16 / 9);
    this.filmBoxEl.style.left = `${this.box.x}px`;
    this.filmBoxEl.style.top = `${this.box.y}px`;
    this.filmBoxEl.style.width = `${this.box.w}px`;
    this.filmBoxEl.style.height = `${this.box.h}px`;
    this._lastCaptionKey = "";

    // Subtle portrait hint below 16:9 letterbox on phones only
    let tip = document.getElementById("portrait-tip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "portrait-tip";
      tip.className = "portrait-tip hidden";
      tip.textContent = "横屏游玩体验更佳";
      this.stageEl.appendChild(tip);
    }
    const isPortraitPhone = this.stageH > this.stageW * 1.15 && this.stageW < 640 && this.box.y > 40;
    if (isPortraitPhone) {
      tip.style.top = `${this.box.y + this.box.h + 18}px`;
      tip.classList.remove("hidden");
    } else {
      tip.classList.add("hidden");
    }
  }

  bindEvents() {
    window.addEventListener("resize", () => {
      this.updateLayout();
      this.render();
    });
    document.addEventListener("fullscreenchange", () => {
      this.updateLayout();
      this.render();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.pauseOnSleep();
      else this.backdrop.tryResume();
    });

    // Retry muted backdrop playback on real iOS/WeChat user gestures (touchend/click are required on iOS Safari)
    const wakeBackdrop = () => {
      if (!this.backdrop.hidden && this.backdrop.wantsPlay && this.backdrop.video.paused) {
        this.backdrop.tryResume();
      }
    };
    window.addEventListener("pointerdown", wakeBackdrop, { passive: true });
    window.addEventListener("touchstart", wakeBackdrop, { passive: true });
    window.addEventListener("touchend", wakeBackdrop, { passive: true });
    window.addEventListener("click", wakeBackdrop, { passive: true });

    // Mouse move wakes HUD
    this.filmBoxEl.addEventListener("pointermove", (e) => {
      if (!this.interactive) return;
      if (this.pending) {
        const rect = this.filmBoxEl.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        if (!this.hud && py > this.box.h * 0.16 && px < this.box.w * 0.895) return;
      }
      this.wakeHUD();
    });

    // Click on stage pauses/resumes film
    this.filmBoxEl.addEventListener("click", (e) => {
      if (e.target.closest("button") || e.target.closest(".seekbar-wrap")) return;
      if (nowSec() < this.guardUntil || !this.interactive) return;
      if (this.toolsOpen) {
        this.toolsOpen = false;
        this.render();
      } else if (!this.waiting && !this.pending) {
        this.toggle();
      } else if (this.waiting) {
        this.selection = -1;
        this.render();
      }
    });

    // Keyboard shortcuts matching main.swift
    window.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey) return;
      const key = e.key;
      const lower = key.toLowerCase();

      if (this.opening) {
        if (!e.repeat && (key === "Escape" || key === "Enter" || key === " ") && this.opening.elapsed > 0.3) {
          e.preventDefault();
          this.completeOpening();
        }
        return;
      }

      if (e.altKey && !this.sheet && !this.title && (key === "ArrowLeft" || key === "ArrowRight")) {
        e.preventDefault();
        this.wakeHUD();
        this.jumpScene(key === "ArrowLeft" ? -1 : 1);
        return;
      }

      if (this.title && !this.sheet && this.catalogOpen && key === "Escape") {
        e.preventDefault();
        this.catalogOpen = false;
        this.render();
        return;
      }

      if (this.settingNow) {
        if (key === "Escape") {
          e.preventDefault();
          this.closeSettings();
        }
        return;
      }

      if (key === "Escape" && this.sheet) {
        e.preventDefault();
        if (this.sheet.type === "detail") this.show({ type: "list", tab: this.sheet.tab });
        else this.back();
        return;
      }

      if (e.repeat) return;

      if (lower === "s" && (this.interactive || this.previewing)) {
        e.preventDefault();
        this.switchCaptions();
        return;
      }

      if (lower === "f" && !this.sheet) {
        e.preventDefault();
        this.toggleFullscreen();
        return;
      }

      if (this.interactive && !this.waiting) {
        const panelMap = { b: "book", p: "people", h: "path", k: "save" };
        if (panelMap[lower]) {
          e.preventDefault();
          this.show({ type: "list", tab: panelMap[lower] });
          return;
        }
      }

      if (this.waiting && this.interactive) {
        const idx = ["1", "2", "3"].indexOf(lower);
        const abc = ["a", "b", "c"].indexOf(lower);
        const pickIdx = idx >= 0 ? idx : abc;
        if (pickIdx >= 0 && pickIdx < this.currentQuestion.options.length) {
          e.preventDefault();
          this.choose(pickIdx);
          return;
        }
        if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") {
          e.preventDefault();
          const n = this.currentQuestion.options.length;
          const rev = key === "ArrowLeft" || key === "ArrowUp";
          this.selection = this.selection < 0 ? (rev ? n - 1 : 0) : (this.selection + (rev ? n - 1 : 1)) % n;
          this.render();
          return;
        }
        if (key === "Enter" && this.selection >= 0) {
          e.preventDefault();
          this.choose(this.selection);
          return;
        }
      }

      if ((key === "ArrowLeft" || key === "ArrowRight") && (this.interactive || this.previewing) && !this.waiting && !this.pending) {
        e.preventDefault();
        this.wakeHUD();
        const delta = key === "ArrowLeft" ? -5 * FPS : 5 * FPS;
        const clock = this.clockScene;
        const target = Math.max(clock.current.first, Math.min(clock.current.last, clock.cursor + delta));
        this.seekToGlobalFrame(target);
        return;
      }

      if (key === " " || key === "Enter") {
        if (document.activeElement && document.activeElement.tagName === "BUTTON" && key === "Enter") return;
        if (this.previewing) {
          e.preventDefault();
          this.toggleReview();
        } else if (!this.sheet) {
          if (this.title) {
            e.preventDefault();
            this.beginFromTitle();
          } else if (this.pending) {
            e.preventDefault();
            this.take();
          } else if (key === " ") {
            e.preventDefault();
            this.toggle();
          }
        }
      }
    });
  }

  /* ==================== AUDIO & PREFERENCES ==================== */

  applyAudio() {
    const gain = this.store.gain;
    const speed = this.store.options.speed;
    this.main.setVolume(gain);
    this.main.setRate(speed);
    this.review.setVolume(gain);
    this.review.setRate(speed);
  }

  adjustOptions(mutator) {
    mutator(this.store.options);
    this.applyAudio();
    this.store.flushOptions();
    this._lastCaptionKey = "";
    this.render();
  }

  resetOptions() {
    this.store.options = defaultOptions();
    this.applyAudio();
    this.store.flushOptions();
    this._lastCaptionKey = "";
    this.render();
  }

  switchCaptions() {
    this.store.options.captions = !this.store.options.captions;
    this.store.flushOptions();
    this._lastCaptionKey = "";
    this.wakeHUD();
    this.say(this.store.options.captions ? "已开启字幕" : "已关闭字幕");
  }

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      const el = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  /* ==================== PROLOGUE OPENING ==================== */

  beginFromTitle() {
    if (!this.title || this.opening || this.sheet) return;
    this.main.unlockFromGesture(assetUrl(this.story.media.main.path));
    this.backdrop.unlockFromGesture();
    const auto = this.store.db.auto;
    if (auto) {
      if (auto.done) this.show({ type: "list", tab: "path" });
      else this.enter(auto);
    } else if (this.store.db.hasSeenOpening) {
      this.enter(defaultPosition());
    } else {
      this.openIntroduction(false);
    }
  }

  openIntroduction(review = false) {
    if (!this.title || this.opening || this.sheet) return;
    this.catalogOpen = false;
    this.opening = {
      review,
      elapsed: 0,
      lastTick: nowSec(),
      primed: false,
      rolling: false,
      rollRate: 1,
    };
    this.backdrop.stop();
    this.render();
  }

  advanceOpening() {
    const seq = this.opening;
    if (!seq) return;
    const now = nowSec();
    const dt = Math.min(0.1, Math.max(0, now - seq.lastTick));
    seq.lastTick = now;
    if (document.hidden) {
      if (seq.rolling) this.main.pause();
      return;
    }
    seq.elapsed += dt;

    const revealStart = 334 / 24;
    if (!seq.review && !this.reduceMotion && seq.elapsed >= 12.55) {
      if (!seq.primed) {
        seq.primed = true;
        const start = defaultPosition();
        const through = secondsOf(new Timeline(this.story, start).nextBoundary());
        this.main.video.classList.remove("hidden");
        this.main.open(assetUrl(this.story.media.main.path), 0, through, false, () => {});
      }
      if (this.main.failed) {
        this.completeOpening();
        return;
      }
      if (seq.elapsed >= revealStart) {
        if (this.main.ready && !seq.playBlocked) {
          if (!seq.rolling) {
            seq.rolling = true;
            seq.rollRate = this.store.options.speed;
          }
          if (this.main.paused) {
            this.main.play(() => {
              seq.playBlocked = true;
            });
          }
        }
        // Only pace against main.now when the video is actually advancing; NEVER deadlock on mobile!
        if (seq.rolling && !seq.playBlocked && this.main.now > 0.02) {
          seq.elapsed = Math.max(seq.elapsed, revealStart + this.main.now / seq.rollRate);
        }
      }
    }

    if (this.openingUI) {
      const ctx = setupHiDPI(this.openingUI.canvas, this.box.w, this.box.h);
      drawPrologueFrame(ctx, this.assets, this.box.w, this.box.h, seq.elapsed, seq.review, this.reduceMotion);
      const skipOpacity = this.reduceMotion ? 1 : 1 - smoothstep((seq.elapsed - 13.63) / 0.48);
      this.openingUI.skipBtn.style.opacity = String(skipOpacity);
    }

    if (seq.elapsed >= 15.0) {
      this.completeOpening();
    }
  }

  completeOpening() {
    const present = this.opening;
    if (!present) return;
    this.opening = null;
    this.openingUI = null;
    if (present.review) {
      this.catalogOpen = true;
      this.render();
      return;
    }
    this.store.db.hasSeenOpening = true;
    this.store.flush();
    if (present.primed && this.main.ready && !this.main.failed) {
      const initial = defaultPosition();
      initial.t = this.main.now;
      initial.localFrame = frameOf(initial.t);
      this.position = this.story.stamp(initial);
      this.title = false;
      this.flash = null;
      this.heard = null;
      this.hud = false;
      this.atEnd = false;
      this.message = "";
      this.guardUntil = nowSec() + 0.3;
      this.dateStart = this.position.localFrame;
      this.main.clearHold();
      this.warmUpcoming();
      this.save();
      this.render();
      if (this.main.paused) this.resume();
    } else {
      this.enter(defaultPosition());
    }
  }

  /* ==================== STORY PLAYBACK & FLOW ==================== */

  warmUpcoming() {
    const urls = [];
    const ch = this.currentChapter;
    const node = this.position.node;
    if (node === "main") {
      if (this.position.answers.length === 0) {
        urls.push(assetUrl(`chapters/${ch.id}/${ch.waits.tip}`));
        urls.push(assetUrl(this.story.media.tip_silver.path));
        urls.push(assetUrl(this.story.media.tip_coins.path));
        urls.push(assetUrl(this.story.media.tip_none.path));
      } else if (this.position.answers.length === 1) {
        urls.push(assetUrl(`chapters/${ch.id}/${ch.waits.inn}`));
        urls.push(assetUrl(this.story.media.accept_all.path));
        urls.push(assetUrl(this.story.media.decline_all.path));
      } else {
        urls.push(assetUrl(`chapters/${ch.id}/${ch.waits.cup}`));
        urls.push(assetUrl(`chapters/${ch.id}/${ch.waits.card_reply}`));
        urls.push(assetUrl(this.story.media["reply-d"].path));
        urls.push(assetUrl(this.story.media["reply-c"].path));
      }
    } else if (node === "reply-d" || node === "reply-c" || node === "reply-a" || node === "reply-b") {
      urls.push(assetUrl(this.story.media.interlude.path));
    } else if (node === "interlude") {
      urls.push(assetUrl(`chapters/${ch.id}/${ch.waits.q2}`));
      urls.push(assetUrl(this.story.media["q2-a"].path));
      urls.push(assetUrl(this.story.media["q2-b"].path));
      urls.push(assetUrl(this.story.media["q2-c"].path));
    } else if (node.startsWith("q2-")) {
      urls.push(assetUrl(this.story.media.outro.path));
      urls.push(assetUrl(`chapters/${ch.id}/${ch.waits.scroll}`));
    }
    this.preloader.warm(urls);
  }

  enter(nextPos, bridge = false, remember = false) {
    const clean = this.story.clean(nextPos);
    if (!clean) return;
    this.dateStart = 0;
    this.touchID = "";
    this.dismissingSpot = null;
    this.witnessedUntil = remember ? nowSec() + 3 : 0;
    if (!bridge) this.heard = null;

    const exitFrame = this.backdrop.captureExitFrame();
    if (exitFrame) {
      this.main.holdImage(exitFrame);
    } else if (bridge && !this.sheet) {
      this.main.holdFrame();
    } else {
      this.main.clearHold();
    }

    const carryCoins =
      bridge &&
      this.position.node === "tip_coins" &&
      clean.node === "main" &&
      this.flash &&
      this.flash.id === "coins" &&
      nowSec() < this.flashEnd &&
      !clean.read.includes("coins");

    this.review.reset();
    this.sheet = null;
    this.catalogOpen = false;
    this.title = false;
    this.identityEnd = 0;
    this.message = "";
    this.atEnd = false;
    this.selection = -1;
    this.toolsOpen = false;
    if (!carryCoins) this.flash = null;

    this.position = clean;
    this.hud = clean.paused && !this.pending;
    this.guardUntil = nowSec() + 0.35;
    this.main.reset();

    if (clean.done) {
      this.save();
      this.home();
      return;
    }

    this.open82();
    this.warmUpcoming();
    this.save();
    this.render();
  }

  open82() {
    const through = this.atInn || this.pending ? this.clip.seconds : secondsOf(this.path82.nextBoundary());
    const url = assetUrl(this.clip.path);
    this.main.open(url, this.position.t, through, this.waiting, () => this.itemReady82());
  }

  itemReady82() {
    this.main.reveal();
    if (!this.flash && !this.waiting && !this.pending && !this.sheet) {
      const e = this.story.recordPlayed(this.position, this.position.t, true);
      if (e && !(e.id === "tang" && this.position.t >= secondsOf(this.story.notices["inn-banner"].show))) {
        const onset = e.revision === "full" ? secondsOf(e.fullFrame) : e.t;
        this.flash = e;
        this.flashEnd = nowSec() + Math.max(0, 4.3 - (this.position.t - onset));
      }
    }
    this.render();
    this.resume();
  }

  resume() {
    if (this.hasChoiceFilm) {
      this.main.pause();
      this.main.setMuted(true);
      return;
    }
    if (!this.playing) return;
    if (this.atEnd) {
      this.atEnd = false;
      this.endReached();
      return;
    }
    this.main.setMuted(this.waiting);
    this.main.play(() => {
      // Mobile browser blocked audio playback outside gesture: cleanly pause & expose Play button
      if (!this.waiting && !this.position.paused) {
        this.position.paused = true;
        this.hud = true;
        this.render();
        this.say("轻点画面播放按钮开始有声放映");
      }
    });
  }

  toggle() {
    if (!this.interactive || this.atInn || !this.main.ready || this.pending) return;
    if (this.hasChoiceFilm) {
      this.position.paused = !this.position.paused;
      this.save();
      this.render();
      return;
    }
    if (this.position.paused) {
      this.position.paused = false;
      this.resume();
    } else {
      this.main.pause();
      this.sample();
      if (!this.pending) {
        this.position.paused = true;
        this.wakeHUD();
      }
    }
    this.save();
    this.render();
  }

  pauseOnSleep() {
    if (this.opening) {
      this.main.pause();
      return;
    }
    if (this.settingNow) return;
    if (this.previewing && !this.previewDone) {
      this.review.pause();
      this.previewPaused = true;
      this.render();
    }
    if (!this.title && !this.position.done && !this.pending && !this.main.failed && !this.atInn) {
      this.main.pause();
      if (!this.sheet) this.sample();
      if (!this.pending) {
        this.position.paused = true;
        this.hud = true;
      }
      this.save();
      this.render();
    }
  }

  sample() {
    if (!this.main.ready || this.pending || this.title || this.position.done || this.atInn) return;
    const path = this.path82;
    const bound = path.nextBoundary();
    const old = this.position.t;
    const boundSec = secondsOf(bound);
    const raw = Math.min(this.main.now, boundSec);
    if (raw < old) return;
    if (raw >= boundSec - 0.002) {
      this.endReached();
      return;
    }
    const prevWait = this.waiting;
    this.position.t = raw;
    this.position.localFrame = frameOf(raw);

    const innShow = secondsOf(this.story.notices["inn-banner"].show);
    if (this.position.node === "main" && old < innShow && raw >= innShow && !this.position.encountered.includes("inn-banner")) {
      this.position.encountered.push("inn-banner");
      this.flash = null;
      this.identityEnd = nowSec() + 3.6;
      this.render();
    }

    if (!prevWait && this.waiting) {
      this.showWait();
      return;
    }

    const cardHintSec = secondsOf(this.story.timing.cardHint);
    if (this.flash && this.flash.id === "card" && old < cardHintSec && raw >= cardHintSec) {
      this.render();
    }

    const note = this.story.recordPlayed(this.position, old);
    if (note) {
      if (note.revision !== "full") {
        this.flash = note;
        this.flashEnd = nowSec() + 4.3;
      } else if (this.flash && this.flash.id === note.id) {
        this.flash = note;
      }
      this.render();
      this.save();
    }
  }

  showWait() {
    if (this.hasChoiceFilm) this.main.pause();
    this.main.setMuted(true);
    this.flash = null;
    this.hud = false;
    this.selection = -1;
    this.render();
    this.save();
  }

  endReached() {
    if (!this.main.ready || this.title || this.position.done || this.pending || this.atInn) return;
    const path = this.path82;
    const frame = path.nextBoundary();
    if (this.main.now < secondsOf(frame) - 0.05 && !this.main.video.ended) return;
    if (this.sheet || this.position.paused) {
      this.atEnd = true;
      return;
    }

    const cg = path.currentGate;
    if (cg && cg.loop !== null && cg.loop !== undefined) {
      this.position.t = secondsOf(cg.loop);
      this.position.localFrame = cg.loop;
      this.main.locate(this.position.t, () => this.resume());
      return;
    }

    const span = path.locate(path.cursor).item;
    const target = span.offset + frame - span.first;
    if (target >= path.total && path.resolved) {
      this.position.t = this.clip.seconds;
      this.position.localFrame = this.clip.frames;
      this.position.done = true;
      this.main.pause();
      this.flash = null;
      this.save();
      this.home();
      return;
    }

    const next = path.positionAt(target, false);
    const dest = new Timeline(this.story, next);
    if (dest.action || dest.currentGate) {
      this.main.pause();
      this.position = next;
      this.selection = -1;
      this.hud = false;
      this.flash = null;
      this.main.limit = this.clip.seconds;
      this.main.locate(next.t, () => {
        this.main.reveal();
        this.render();
        this.resume();
      });
      this.save();
      this.render();
    } else {
      this.enter(next, true);
    }
  }

  choose(i) {
    if (!this.interactive) return;
    const q = this.currentQuestion;
    const next = this.path82.pick(i);
    if (!next) return;

    // Capture closing animation snapshot
    if (!this.reduceMotion && this.choiceButtons.length) {
      const t0 = nowSec();
      this.closingChoices = {
        start: t0,
        picked: i,
        items: this.choiceButtons.map((b) => ({
          x: parseFloat(b.style.left),
          y: parseFloat(b.style.top),
          w: parseFloat(b.style.width),
          h: parseFloat(b.style.height),
          label: b._choiceMeta.label,
          strip: b._choiceMeta.layout.strip,
          fontSize: b._choiceMeta.layout.fontSize,
          initialProgress: smoothstep((t0 - b._choiceMeta.unfoldAt) / 0.32),
        })),
      };
    }

    const remember = q.id === "inn" || (q.id === "card_reply" && next.answers[next.answers.length - 1] === "reply-d");
    this.enter(next, this.main.ready, remember);
  }

  take() {
    if (!this.interactive || !this.main.ready) return;
    const spot = this.pending;
    if (!spot) return;
    const next = this.path82.click(spot.key);
    if (!next) return;

    if (!this.reduceMotion) {
      this.dismissingSpot = { spot, start: nowSec() };
    }
    const exitFrame = this.backdrop.captureExitFrame();
    if (exitFrame) {
      this.main.holdImage(exitFrame);
      this.backdrop.stop();
    }
    this.position = next;
    this.hud = false;
    this.guardUntil = nowSec() + 0.42;
    this.selection = -1;
    this.main.limit = secondsOf(this.path82.nextBoundary());
    this.main.locate(next.t, () => {
      this.main.reveal();
      this.render();
      this.resume();
    });
    this.save();
    this.render();
  }

  seekToGlobalFrame(globalFrame) {
    if (this.previewing) {
      const pt = this.sheet.point;
      const targetSec = pt.start + globalFrame / FPS;
      this.previewDone = false;
      this.review.locate(targetSec, () => {
        if (!this.previewPaused) this.review.play();
        this.render();
      });
      return;
    }
    const next = this.path82.positionAt(globalFrame, true);
    this.enter(next, false);
    this.wakeHUD();
  }

  jumpScene(delta) {
    const nb = this.clockScene.neighbor(delta);
    if (!nb) return;
    this.seekToGlobalFrame(nb.first);
  }

  replayStory(point, fromPrompt = false) {
    const t = fromPrompt ? point.t : point.start;
    const fresh = this.story.rewind(this.position, point.node, t);
    if (!fresh) return;
    this.enter(fresh);
  }

  /* ==================== SHEETS & MODALS ==================== */

  show(newSheet) {
    if (!this.sheet && !this.title && !this.position.done && !this.main.failed) {
      this.main.pause();
      if (!this.position.paused) this.sample();
      this.save();
    }
    if (this.previewing) this.review.reset();
    this.selection = -1;
    this.flash = null;
    this.identityEnd = 0;
    this.sheet = newSheet;

    if (newSheet.type === "detail") {
      const list = this.story.rows(this.position, newSheet.tab, this.store.db.pins);
      const found = list.find((e) => e.id === newSheet.entry.id);
      if (!found) {
        this.sheet = { type: "list", tab: newSheet.tab };
      } else {
        this.sheet = { type: "detail", tab: newSheet.tab, entry: found };
        const ek = entryKey(found);
        if (!this.position.read.includes(ek)) {
          this.position.read.push(ek);
          if (this.title && this.store.db.auto && !this.store.db.auto.read.includes(ek)) {
            this.store.db.auto.read.push(ek);
          }
          this.save();
        }
      }
    } else if (newSheet.type === "preview") {
      this.previewDone = false;
      this.previewPaused = false;
      const pt = newSheet.point;
      this.review.video.classList.remove("hidden");
      this.review.open(assetUrl(this.story.media[pt.node].path), pt.start, pt.end, false, () => {
        if (!this.previewing) return;
        if (!this.previewPaused) this.review.play();
        this.render();
      });
    }
    this.render();
  }

  finishReview() {
    if (!this.previewing || this.previewDone) return;
    this.review.pause();
    if (this.waiting) {
      this.back();
      return;
    }
    this.previewDone = true;
    this.render();
  }

  toggleReview() {
    if (!this.previewing || !this.review.ready) return;
    if (this.previewDone) {
      this.show({ type: "preview", point: this.sheet.point });
      return;
    }
    this.previewPaused = !this.previewPaused;
    if (this.previewPaused) this.review.pause();
    else this.review.play();
    this.render();
  }

  openSettings() {
    if (this.opening || this.sheet) return;
    this.main.pause();
    const preview = this.title || this.position.done ? this.assets.ui.cover : this.main.captureDataCanvas() || this.assets.ui.cover;
    this.settingsCapture = {
      began: nowSec(),
      preview,
      line: this.title ? "字幕示例" : this.heard || "字幕示例",
      expanded: false,
    };
    this.sheet = { type: "preferences" };
    this.render();
  }

  closeSettings() {
    const snap = this.settingsCapture;
    if (!snap) return;
    if (snap.expanded) {
      snap.expanded = false;
      this.render();
      return;
    }
    const elapsed = nowSec() - snap.began;
    for (const k of ["flashEnd", "messageEnd", "hudEnd", "identityEnd", "witnessedUntil", "lastSave"]) {
      if (this[k] > 0) this[k] += elapsed;
    }
    this.settingsCapture = null;
    this.sheet = null;
    this.guardUntil = nowSec() + 0.3;
    this.render();
    this.resume();
  }

  back() {
    if (this.settingNow) {
      this.closeSettings();
      return;
    }
    this.review.reset();
    this.review.video.classList.add("hidden");
    this.sheet = null;
    this.message = "";
    this.messageEnd = 0;
    this.guardUntil = nowSec() + 0.3;
    this.selection = -1;
    if (this.waiting || this.pending) this.hud = false;
    else if (this.interactive) {
      this.hud = true;
      this.hudEnd = nowSec() + 2.35;
    }
    this.render();
    this.resume();
  }

  togglePin(entry, tab) {
    const idx = this.store.db.pins.indexOf(entry.id);
    if (idx >= 0) {
      this.store.db.pins.splice(idx, 1);
      if (tab === "star") this.sheet = { type: "list", tab: "star" };
    } else {
      this.store.db.pins.push(entry.id);
    }
    this.save();
    this.render();
  }

  executeConfirm(action) {
    this.main.unlockFromGesture();
    this.backdrop.unlockFromGesture();
    if (action.kind === "restart") {
      this.enter(defaultPosition());
    } else if (action.kind === "load") {
      const slot = this.store.db.slots[action.slot];
      if (slot) this.enter(slot.record);
    } else if (action.kind === "write") {
      this.store.db.slots[action.slot] = {
        record: this.story.stamp(this.position),
        date: new Date().toISOString(),
      };
      this.save();
      this.show({ type: "list", tab: "save" });
      this.say(this.store.errorText || this.story.text("save.ok", "已存到本机"));
    } else if (action.kind === "rewind") {
      const next = this.story.rewind(this.position, action.point.node, action.point.t);
      if (next) this.enter(next);
    }
  }

  home() {
    this.main.reset();
    this.main.clearHold();
    this.review.reset();
    this.review.video.classList.add("hidden");
    this.title = true;
    this.sheet = null;
    this.catalogOpen = false;
    this.position = this.store.db.auto ? this.story.clean(this.store.db.auto) || defaultPosition() : defaultPosition();
    this.identityEnd = 0;
    this.witnessedUntil = 0;
    this.flash = null;
    this.message = "";
    this.hud = false;
    this.selection = -1;
    this.render();
  }

  save() {
    if (this.settingNow) return;
    this.lastSave = nowSec();
    if (!this.title && !this.main.failed) {
      this.store.db.auto = this.story.stamp(this.position);
    }
    this.store.flush();
  }

  wakeHUD() {
    if (!this.interactive) return;
    this.hudEnd = nowSec() + 2.35;
    if (!this.hud) {
      this.hud = true;
      this.render();
    }
  }

  say(txt) {
    this.message = txt;
    this.messageEnd = nowSec() + 2.4;
    this.updateToast();
  }

  updateToast() {
    const msg = !this.settingNow ? this.message || (this.title ? this.store.errorText : "") : "";
    if (!msg) {
      this.toastEl.classList.add("hidden");
      return;
    }
    this.toastEl.textContent = msg;
    this.toastEl.style.top = this.interactive ? `${this.box.y + 28 * (this.box.w / 1280)}px` : "auto";
    this.toastEl.style.bottom = this.interactive ? "auto" : "24px";
    this.toastEl.classList.remove("hidden");
  }

  /* ==================== RENDERING & ANIMATION LOOP ==================== */

  synchronizeBackdrop() {
    if (this.opening) {
      this.backdrop.stop();
      return;
    }
    const ch = this.currentChapter;
    const spot = this.interactive ? this.pending : null;
    const q = this.waiting && this.interactive ? this.currentQuestion : null;

    if (spot && ch.waits && ch.waits[spot.key]) {
      const mUrl = assetUrl(`chapters/${ch.id}/${ch.waits[spot.key]}`);
      const pUrl = assetUrl(`chapters/${ch.id}/${ch.waitPosters[spot.key]}`);
      this.backdrop.show(`${ch.id}#${spot.key}`, mUrl, pUrl, !document.hidden);
    } else if (q && ch.waits && ch.waits[q.id]) {
      const mUrl = assetUrl(`chapters/${ch.id}/${ch.waits[q.id]}`);
      const pUrl = assetUrl(`chapters/${ch.id}/${ch.waitPosters[q.id]}`);
      const running = !document.hidden && (this.atInn || !this.position.paused);
      this.backdrop.show(`${ch.id}#${q.id}`, mUrl, pUrl, running);
    } else if (this.title && !this.previewing && !this.settingNow) {
      const mUrl = assetUrl(`chapters/${ch.id}/${ch.film}`);
      const pUrl = assetUrl(`chapters/${ch.id}/${ch.poster}`);
      this.backdrop.show(`home${ch.id}`, mUrl, pUrl, !this.sheet && !this.catalogOpen && !document.hidden && !this.reduceMotion);
    } else {
      this.backdrop.stop();
    }
  }

  render() {
    this.synchronizeBackdrop();

    // Main video visibility
    const showMain = !this.title && !this.position.done && !this.previewing && !this.main.failed;
    this.main.video.classList.toggle("hidden", !showMain && !(this.opening && this.opening.primed));
    this.review.video.classList.toggle("hidden", !this.previewing);

    // Clear layers
    this.hudLayerEl.innerHTML = "";
    this.overlayRootEl.innerHTML = "";
    this.overlayRootEl.classList.add("hidden");
    this.openingUI = null;

    if (this.opening) {
      this.overlayRootEl.classList.remove("hidden");
      this.openingUI = renderPrologueOverlay(this, this.overlayRootEl, this.box);
      const ctx = setupHiDPI(this.openingUI.canvas, this.box.w, this.box.h);
      drawPrologueFrame(ctx, this.assets, this.box.w, this.box.h, this.opening.elapsed, this.opening.review, this.reduceMotion);
      this.clearCaptions();
      this.clearFX();
      return;
    }

    if (this.settingNow) {
      this.overlayRootEl.classList.remove("hidden");
      renderSettings(this, this.overlayRootEl, this.box, this.stageW, this.stageH);
      this.updateToast();
      this.clearCaptions();
      this.clearFX();
      return;
    }

    if (this.previewing) {
      renderStageHUD(this, this.hudLayerEl, this.box);
      this.updateToast();
      this.paintCaptions();
      return;
    }

    if (this.title) {
      renderHome(this, this.hudLayerEl, this.box);
    } else if (!this.sheet) {
      renderStageHUD(this, this.hudLayerEl, this.box);
    }

    if (this.sheet) {
      this.overlayRootEl.classList.remove("hidden");
      if (this.sheet.type === "list") {
        if (this.sheet.tab === "path") renderBranchMap(this, this.overlayRootEl, this.stageW, this.stageH);
        else renderLibrary(this, this.overlayRootEl, this.sheet.tab, this.stageW, this.stageH);
      } else if (this.sheet.type === "detail") {
        renderDetail(this, this.overlayRootEl, this.sheet.tab, this.sheet.entry, this.stageW, this.stageH);
      } else if (this.sheet.type === "confirm") {
        renderConfirm(this, this.overlayRootEl, this.sheet.action, this.stageW, this.stageH);
      }
    }

    this.updateToast();
    this.paintCaptions();
    this.paintFX();
  }

  clearCaptions() {
    this._lastCaptionKey = "";
    setupHiDPI(this.captionCanvas, this.box.w, this.box.h);
  }

  clearFX() {
    setupHiDPI(this.fxCanvas, this.box.w, this.box.h);
  }

  displayedCue() {
    if (!this.store.options.captions) return null;
    if (this.previewing) {
      if (this.previewDone || !this.review.ready || this.review.failed) return null;
      const pt = this.sheet.point;
      const t = this.review.now;
      if (t < pt.start - 0.001 || t >= pt.end) return null;
      const file = this.story.media[pt.node].fileName;
      return this.story.cue(file, frameOf(t));
    }
    if (!this.interactive || this.waiting || !this.main.ready || this.pending) return null;
    const t = this.main.now;
    if (this.clip.at !== undefined && this.clip.at !== null && t >= this.clip.at) return null;
    return this.story.cue(this.clip.fileName, frameOf(t));
  }

  paintCaptions() {
    const cue = this.displayedCue();
    const controls = (this.hud || this.position.paused || this.previewing) && !this.pending;
    const key = `${cue ? cue.text : ""}|${controls}|${this.store.options.size}|${this.box.w}`;
    if (key === this._lastCaptionKey) return;
    this._lastCaptionKey = key;
    const ctx = setupHiDPI(this.captionCanvas, this.box.w, this.box.h);
    if (cue) {
      drawCaption(ctx, cue.text, this.box.w, this.box.h, controls, this.store.captionScale);
    }
  }

  paintFX() {
    const ctx = setupHiDPI(this.fxCanvas, this.box.w, this.box.h);
    if (this.title || this.sheet || this.opening) return;

    const now = nowSec();
    const s = this.box.w / 1280;
    const cs = Math.max(0.81, s);
    const frame = frameOf(this.position.t);

    // 1. Opening river era caption: frames 4..96 of main
    if (this.interactive && this.main.ready && this.position.node === "main" && frame >= 4 && frame < 96) {
      const a = this.reduceMotion ? 1 : smoothstep((frame - Math.max(3, this.dateStart)) / 12) * smoothstep((96 - frame) / 11);
      if (a > 0.005) {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(0, this.box.h - 275 * s);
        ctx.scale(s, s);
        ctx.save();
        ctx.translate(184, 96);
        ctx.scale(1, 0.307);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 350);
        g.addColorStop(0, "rgba(7,13,11,0.84)");
        g.addColorStop(0.52, "rgba(11,16,12,0.59)");
        g.addColorStop(1, "rgba(10,21,18,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 350, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        drawTextLine(ctx, "大周天授二年　二月", 86, 48, 430, 57, 32, "#ffde9c", "left", 2.5, true);
        drawTextLine(ctx, "公元 691 年 · 神都洛阳", 87, 106, 410, 42, 21.5, "#fff5df", "left", 1.85, true);
        ctx.strokeStyle = "rgba(247,209,142,0.82)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(65, 66);
        ctx.lineTo(65, 139);
        ctx.stroke();
        drawSpark(ctx, 65, 61, 5.8, "#ffdb90");
        drawSpark(ctx, 65, 144, 3.4, "#ffdb90");
        ctx.restore();
      }
    }

    // 2. Scroll note: frames 119..179 of interlude
    if (this.interactive && this.main.ready && this.position.node === "interlude" && frame >= 119 && frame < 179) {
      const fade = this.reduceMotion ? 1 : Math.min(1, Math.min(frame - 118, 179 - frame) / 6);
      ctx.save();
      ctx.globalAlpha = fade;
      const nx = 68 * s, ny = 406 * s, nw = 310 * s, nh = 80 * s;
      blendRect(ctx, nx, ny, nw, nh, "rgba(25,14,9,0.80)", "rgba(25,14,9,0)", true);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(nx, ny, 2 * s, nh);
      drawTextLine(ctx, "洛阳新刻诗笺", nx + 20 * s, ny + 7 * s, 245 * s, 35 * s, 23 * s, COLORS.gold, "left", 2 * s, true);
      drawTextLine(ctx, "备寄闺女", nx + 20 * s, ny + 43 * s, 220 * s, 28 * s, Math.max(13, 17 * s), COLORS.ivory, "left", 2 * s, true);
      ctx.restore();
    }

    // 3. Witnessed choice toast (【有人记住了你的回答】)
    if (this.witnessedUntil > now && !this.waiting && !this.pending) {
      const wy = this.box.h * 0.075, ww = 343 * cs, wh = 56 * cs;
      blendRect(ctx, 0, wy, ww, wh, "rgba(17,28,25,0.95)", "rgba(17,28,25,0)", true);
      drawSpark(ctx, 28 * cs, wy + wh / 2, 5 * cs, COLORS.gold);
      drawTextLine(ctx, "【有人记住了你的回答】", 42 * cs, wy, ww - 42 * cs, wh, 21 * cs, COLORS.ivory, "left", 1.5 * cs, true);
    }

    // 4. Innkeeper identity badge
    if (this.identityEnd > now && !this.waiting && !this.pending) {
      const identity = "旧客栈掌柜 · 唐敖候考住店半年";
      const fs = this.box.w * 0.0145;
      ctx.font = `normal ${fs}px STKaiti, serif`;
      const iw = ctx.measureText(identity).width + fs * 2.8;
      const ih = fs * 2.5;
      const ix = this.box.w - iw;
      const iy = this.box.h * 0.252;
      blendRect(ctx, ix, iy, iw, ih, "rgba(24,41,37,0)", "rgba(23,39,36,0.92)", true);
      drawTextLine(ctx, identity, ix, iy, iw, ih, fs, COLORS.ivory, "center", 0, true);
    }

    // 5. Choice bottom gradient + prompt title
    if (this.waiting && this.interactive) {
      const q = this.currentQuestion;
      const layout = computeChoiceLayout(this.box.w, this.box.h, q.labels);
      const gy = this.box.h * 0.738;
      const gh = this.box.h * 0.262;
      const g = ctx.createLinearGradient(0, gy, 0, gy + gh);
      g.addColorStop(0, "rgba(19,12,8,0)");
      g.addColorStop(0.3, "rgba(19,12,8,0.12)");
      g.addColorStop(0.65, "rgba(16,10,7,0.38)");
      g.addColorStop(1, "rgba(16,10,7,0.72)");
      ctx.fillStyle = g;
      ctx.fillRect(0, gy, this.box.w, gh);

      const prog = this.reduceMotion ? 1 : smoothstep((now - this.choiceSince + 0.04) / 0.18);
      const tr = layout.titleRect;
      ctx.save();
      ctx.globalAlpha = prog;
      drawTextLine(ctx, q.title, tr.x, tr.y + 4 * (1 - prog), tr.w, tr.h, layout.titleSize, "#ffedc3", "center", layout.titleSize * 0.052, true);
      ctx.restore();
    }

    // 6. Choice exit fade animation
    if (this.closingChoices) {
      const age = now - this.closingChoices.start;
      if (age > 0.235) {
        this.closingChoices = null;
      } else {
        this.closingChoices.items.forEach((it, idx) => {
          const sel = idx === this.closingChoices.picked;
          const rest = 1 - smoothstep((age - (sel ? 0.055 : 0)) / (sel ? 0.168 : 0.125));
          if (rest > 0.005) {
            ctx.save();
            ctx.translate(it.x, it.y);
            drawScrollChoice(ctx, this.assets, it.w, it.h, it.strip, it.fontSize, it.label, rest * it.initialProgress, sel ? 1 : 0, sel ? 1 - rest * 0.55 : 0);
            ctx.restore();
          }
        });
      }
    }

    // 7. Hotspot animated gold pendant
    if (this.pending && this.main.ready && this.interactive) {
      const elapsed = Math.max(0, now - this.touchBegan);
      drawTouchPendant(ctx, this.assets, this.pending, this.box.w, this.box.h, elapsed, this.hotspotHovered || Boolean(this.sealBtnEl && this.sealBtnEl._state.hover), false);
    } else if (this.dismissingSpot) {
      const elapsed = now - this.dismissingSpot.start;
      if (elapsed * 1000 >= this.dismissingSpot.spot.trailMS) {
        this.dismissingSpot = null;
      } else {
        drawTouchPendant(ctx, this.assets, this.dismissingSpot.spot, this.box.w, this.box.h, elapsed, false, true);
      }
    }
  }

  startLoop() {
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      if (this.opening) {
        this.advanceOpening();
        return;
      }
      if (this.settingNow) return;

      const now = nowSec();
      if (this.message && now >= this.messageEnd) {
        this.message = "";
        this.updateToast();
      }
      if (this.witnessedUntil > 0 && now >= this.witnessedUntil) {
        this.witnessedUntil = 0;
      }
      if (this.identityEnd > 0 && now >= this.identityEnd) {
        this.identityEnd = 0;
      }
      if (this.flash && now >= this.flashEnd) {
        this.flash = null;
        this.render();
      }
      if (this.hud && !this.toolsOpen && (!this.position.paused || this.pending) && now >= this.hudEnd && !this.sheet && !this.holdingSeekBar) {
        this.hud = false;
        this.render();
      }

      this.main.checkLimit();
      this.review.checkLimit();

      if (this.playing) {
        if (!this.waiting && !this.main.paused && this.store.gain > 0) {
          const f = frameOf(this.main.now);
          const cue = this.story.cue(this.clip.fileName, f);
          if (cue && f > cue.startFrame) this.heard = cue.text;
        }
        this.sample();
      }
      if (this.playing && now - this.lastSave > 1.2) {
        this.save();
      }
      if (this.previewing && this.review.ready && !this.previewPaused && !this.previewDone) {
        if (this.review.now >= this.sheet.point.end) this.finishReview();
      }

      // Repaint animating choice buttons during reveal window
      if (this.waiting && this.interactive && !this.reduceMotion && now - this.choiceSince < 0.6) {
        for (const b of this.choiceButtons) b._redraw();
      }
      // Repaint breathing jade seal
      if (this.pending && this.sealBtnEl && !this.reduceMotion) {
        this.sealBtnEl._redraw();
      }

      this.paintCaptions();
      this.paintFX();
      if (this.seekBarEl) paintSeekBar(this);
      if (this.timerEl) paintTimer(this);
    };
    this._rafId = requestAnimationFrame(tick);
  }
}

const game = new Game();
game.init();
