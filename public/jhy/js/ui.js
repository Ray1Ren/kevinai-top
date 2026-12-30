/**
 * 《镜花缘 · 序章》界面控制器
 */

import { STORYLINE_TABS } from "./story.js?v=20261230e";
import { assetUrl } from "./media.js?v=20261230e";

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export class UIController {
  constructor(els, callbacks) {
    this.els = els;
    this.cb = callbacks;
    this.hudTimer = null;
    this.hudVisible = false;
    this.isScrubbing = false;
    this.storyTab = "s01";
    this.toastTimer = null;
    this._qteCleanup = null;
    this._choiceEls = null;
    this._hudEls = null;
    this._lastSub = "";
    this._lastLyric = "";
    this._badgeKey = "";
  }

  showToast(msg, ms = 2200) {
    clearTimeout(this.toastTimer);
    this.els.toastBar.textContent = msg;
    this.els.toastBar.classList.remove("is-hidden");
    this.toastTimer = setTimeout(() => {
      this.els.toastBar.classList.add("is-hidden");
    }, ms);
  }

  /* ================= Home Screen ================= */
  renderHome({ hasProgress, muted, ready }) {
    this.els.homeBackdrop.classList.remove("is-hidden");
    this.els.homeLayer.classList.remove("is-hidden");
    this.els.hudLayer.classList.add("is-hidden");
    this.els.choiceLayer.classList.add("is-hidden");
    this.els.qteLayer.classList.add("is-hidden");
    this.els.endingLayer.classList.add("is-hidden");
    this.els.subtitleLayer.classList.add("is-hidden");
    this.els.lyricLayer.classList.add("is-hidden");
    this.els.badgeLayer.innerHTML = "";

    const startLabel = ready ? (hasProgress ? "继续试玩" : "开始试玩") : "载入画卷…";
    this.els.homeLayer.innerHTML = `
      <div class="home-top">
        <div class="home-brand">
          <img class="home-title-img" src="${assetUrl("ui/title_logo.webp")}" alt="镜花缘" />
          <div class="home-subtitle">序章　·　洛城春宴 · 端门骤雨</div>
        </div>
        <div class="home-tools">
          <button type="button" class="home-tool-btn" data-act="storyline">故事线</button>
          <button type="button" class="home-tool-btn" data-act="sound">${muted ? "声音：关" : "声音：开"}</button>
        </div>
      </div>
      <div class="home-bottom">
        <div class="home-tagline">十一年寒窗一朝探花，半日春风半世苍茫</div>
        <div class="home-cta-group">
          <button type="button" class="home-start-btn" data-act="start" ${ready ? "" : "disabled"}>${startLabel}</button>
          <div class="home-secondary-links">
            ${hasProgress ? '<button type="button" class="home-link-btn" data-act="restart">从头开始</button>' : ""}
          </div>
        </div>
      </div>
    `;

    this.els.homeLayer.querySelector('[data-act="start"]').addEventListener("click", () => this.cb.onStart());
    this.els.homeLayer.querySelector('[data-act="storyline"]').addEventListener("click", () => this.cb.onOpenStoryline());
    this.els.homeLayer.querySelector('[data-act="sound"]').addEventListener("click", () => this.cb.onToggleMute());
    const restartBtn = this.els.homeLayer.querySelector('[data-act="restart"]');
    if (restartBtn) restartBtn.addEventListener("click", () => this.cb.onRestart());
  }

  hideHome() {
    this.els.homeLayer.classList.add("is-hidden");
    this.els.homeBackdrop.classList.add("is-hidden");
  }

  /* ================= Subtitles & Lyrics ================= */
  setSubtitle(text) {
    const clean = text || "";
    if (clean === this._lastSub) return;
    this._lastSub = clean;
    if (!clean) {
      this.els.subtitleLayer.classList.add("is-hidden");
      this.els.subtitleText.textContent = "";
    } else {
      this.els.subtitleText.textContent = clean;
      this.els.subtitleLayer.classList.remove("is-hidden");
    }
  }

  setLyric(item) {
    if (!item || item.fade <= 0.01) {
      if (this._lastLyric !== "") {
        this._lastLyric = "";
        this.els.lyricLayer.classList.add("is-hidden");
        this.els.lyricText.textContent = "";
      }
      return;
    }
    this.els.lyricLayer.classList.remove("is-hidden");
    if (this._lastLyric !== item.text) {
      this._lastLyric = item.text;
      this.els.lyricText.textContent = item.text;
    }
    this.els.lyricText.style.opacity = String(item.fade.toFixed(3));
    this.els.lyricText.style.transform = `translateY(${item.dy.toFixed(1)}px)`;
  }

  setBadge(type) {
    if (this._badgeKey === type) return;
    this._badgeKey = type;
    if (!type) {
      this.els.badgeLayer.innerHTML = "";
    } else if (type === "cui") {
      this.els.badgeLayer.innerHTML = `
        <div class="cui-nameplate">
          <div class="cui-name">崔景衡</div>
          <div class="cui-sub">关中世家</div>
        </div>
      `;
    } else if (type === "witness") {
      this.els.badgeLayer.innerHTML = `
        <div class="witness-badge">
          <span class="witness-dot"></span>
          <span>有人记住了你的回答</span>
        </div>
      `;
    }
  }

  showIntertitle(text) {
    this.els.intertitleLayer.textContent = text;
    this.els.intertitleLayer.classList.remove("is-hidden");
  }

  hideIntertitle() {
    this.els.intertitleLayer.classList.add("is-hidden");
  }

  /* ================= Choice Overlay (NO PAUSE BUTTON) ================= */
  showChoice(question, onPick) {
    this.hideHUDPlayback();
    this.els.choiceLayer.classList.remove("is-hidden");
    const hasTimer = question.limit > 0;
    this.els.choiceLayer.innerHTML = `
      ${hasTimer ? `
        <div class="choice-timer-wrap">
          <div class="choice-timer-track"><div class="choice-timer-fill" id="choice-timer-fill"></div></div>
          <div class="choice-timer-sec" id="choice-timer-sec">${Math.ceil(question.limit)}</div>
        </div>` : ""}
      <div class="choice-question">${question.title}</div>
      <div class="choice-options">
        ${question.options.map((opt, idx) => `
          <button type="button" class="choice-btn" data-choice-idx="${idx}">${opt.label}</button>
        `).join("")}
      </div>
    `;
    this._choiceEls = {
      fill: this.els.choiceLayer.querySelector("#choice-timer-fill"),
      sec: this.els.choiceLayer.querySelector("#choice-timer-sec"),
    };
    this.els.choiceLayer.querySelectorAll(".choice-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.getAttribute("data-choice-idx"));
        onPick(idx);
      });
    });
  }

  updateChoiceTimer(remaining, limit) {
    if (!this._choiceEls || !this._choiceEls.fill || limit <= 0) return;
    const ratio = Math.max(0, Math.min(1, remaining / limit));
    this._choiceEls.fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    this._choiceEls.sec.textContent = String(Math.max(0, Math.ceil(remaining)));
  }

  hideChoice() {
    this.els.choiceLayer.classList.add("is-hidden");
    this.els.choiceLayer.innerHTML = "";
    this._choiceEls = null;
  }

  /* ================= QTE UIs ================= */
  clearQTE() {
    if (this._qteCleanup) {
      this._qteCleanup();
      this._qteCleanup = null;
    }
    this.els.qteLayer.classList.add("is-hidden");
    this.els.qteLayer.innerHTML = "";
  }

  showJadeQTE(onTrigger) {
    this.clearQTE();
    this.els.qteLayer.classList.remove("is-hidden");
    // Interactive hit zones (normalized 16:9 coordinates)
    // Jade: x 895..1190 (46.6%..62.0%), y 128..340 (11.8%..31.5%)
    // Wrist: x 1280..1580 (66.7%..82.3%), y 65..265 (6.0%..24.5%)
    // Plate: centered (50%, 75%)
    this.els.qteLayer.innerHTML = `
      <div class="qte-jade-hotspot" data-hit="wrist" style="left:65%;top:5%;width:18%;height:22%;" aria-label="拍开他"></div>
      <div class="qte-jade-hotspot" data-hit="jade" style="left:45.5%;top:11%;width:17%;height:21%;" aria-label="护住玉牌"></div>
      <button type="button" class="qte-jade-plate" data-hit="plate">
        <span>拍开他！</span>
        <span class="qte-jade-timer"><span class="qte-jade-timer-fill" id="jade-timer-fill"></span></span>
      </button>
    `;
    const fire = (e) => {
      if (e) e.stopPropagation();
      onTrigger(true);
    };
    this.els.qteLayer.querySelectorAll("[data-hit]").forEach((el) => {
      el.addEventListener("pointerdown", fire);
      el.addEventListener("click", fire);
    });
    const fill = this.els.qteLayer.querySelector("#jade-timer-fill");
    return {
      update(remRatio) {
        if (fill) fill.style.transform = `scaleX(${Math.max(0, Math.min(1, remRatio)).toFixed(4)})`;
      },
    };
  }

  showLatchQTE(onTrigger) {
    this.clearQTE();
    this.els.qteLayer.classList.remove("is-hidden");
    this.els.qteLayer.innerHTML = `
      <div class="qte-latch-rail" id="latch-rail" role="slider" aria-label="向右滑插上门闩" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
        <div class="qte-latch-track" id="latch-track">
          <div class="qte-latch-groove"></div>
          <div class="qte-latch-fill" id="latch-fill"></div>
          <div class="qte-latch-chevrons"><span>›</span><span>›</span><span>›</span></div>
          <div class="qte-latch-knob" id="latch-knob">‖</div>
        </div>
        <div class="qte-latch-label">向右滑　插上门闩</div>
        <div class="qte-latch-timer"><div class="qte-latch-timer-fill" id="latch-timer-fill"></div></div>
      </div>
    `;

    const rail = this.els.qteLayer.querySelector("#latch-rail");
    const track = this.els.qteLayer.querySelector("#latch-track");
    const knob = this.els.qteLayer.querySelector("#latch-knob");
    const fill = this.els.qteLayer.querySelector("#latch-fill");
    const timerFill = this.els.qteLayer.querySelector("#latch-timer-fill");

    let startX = null;
    let startY = null;
    let activePtr = null;
    let done = false;

    const setProgress = (p) => {
      const clamped = Math.max(0, Math.min(1, p));
      const maxTravel = Math.max(40, track.clientWidth - knob.clientWidth);
      knob.style.left = `${(clamped * maxTravel).toFixed(1)}px`;
      fill.style.width = `${(clamped * maxTravel).toFixed(1)}px`;
      rail.setAttribute("aria-valuenow", String(Math.round(clamped * 100)));
    };

    const complete = () => {
      if (done) return;
      done = true;
      setProgress(1);
      onTrigger(true);
    };

    const onDown = (e) => {
      e.stopPropagation();
      if (done) return;
      activePtr = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      rail.classList.add("is-dragging");
      try { rail.setPointerCapture(e.pointerId); } catch (_) {}
    };

    const onMove = (e) => {
      if (done || startX === null || (activePtr !== null && e.pointerId !== activePtr)) return;
      const dx = e.clientX - startX;
      const dy = Math.abs(e.clientY - startY);
      const travelTarget = Math.max(54, this.els.filmBox.clientWidth * 0.06);
      const p = dx > 0 && dx >= dy * 0.55 ? dx / travelTarget : 0;
      setProgress(p);
      if (p >= 1) complete();
    };

    const onUp = (e) => {
      if (done || startX === null) return;
      const dx = e.clientX - startX;
      const travelTarget = Math.max(54, this.els.filmBox.clientWidth * 0.06);
      if (dx >= travelTarget * 0.85) {
        complete();
        return;
      }
      startX = null;
      startY = null;
      activePtr = null;
      rail.classList.remove("is-dragging");
      setProgress(0);
    };

    rail.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    this._qteCleanup = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    return {
      update(remRatio) {
        if (timerFill) timerFill.style.transform = `scaleX(${Math.max(0, Math.min(1, remRatio)).toFixed(4)})`;
      },
      triggerComplete: complete,
    };
  }

  showWallHoldQTE(onHoldChange) {
    this.clearQTE();
    this.els.qteLayer.classList.remove("is-hidden");
    const r = 19;
    const circ = 2 * Math.PI * r;
    this.els.qteLayer.innerHTML = `
      <div class="qte-wall-box" id="wall-box" role="button" aria-label="长按死抠墙砖，千万别闭眼">
        <svg class="qte-wall-ring" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="${r}" fill="none" stroke="rgba(240,208,138,0.34)" stroke-width="4" />
          <circle id="wall-arc" cx="24" cy="24" r="${r}" fill="none" stroke="#ffdc95" stroke-width="5" stroke-linecap="round"
            stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${circ.toFixed(2)}"
            transform="rotate(-90 24 24)" />
          <circle id="wall-core" cx="24" cy="24" r="6" fill="#ffdc95" />
        </svg>
        <div class="qte-wall-text" id="wall-text">长按死抠墙砖，千万别闭眼！</div>
        <div class="qte-wall-sec" id="wall-sec">10</div>
      </div>
    `;

    const box = this.els.qteLayer.querySelector("#wall-box");
    const arc = this.els.qteLayer.querySelector("#wall-arc");
    const core = this.els.qteLayer.querySelector("#wall-core");
    const txt = this.els.qteLayer.querySelector("#wall-text");
    const sec = this.els.qteLayer.querySelector("#wall-sec");

    const onDown = (e) => {
      e.preventDefault();
      e.stopPropagation();
      onHoldChange(true);
    };
    const onUp = (e) => {
      if (e) e.stopPropagation();
      onHoldChange(false);
    };
    const preventCtx = (e) => e.preventDefault();

    box.addEventListener("pointerdown", onDown);
    box.addEventListener("contextmenu", preventCtx);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    this._qteCleanup = () => {
      box.removeEventListener("contextmenu", preventCtx);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    return {
      update(progress, holding, secLeft) {
        const p = Math.max(0, Math.min(1, progress));
        arc.setAttribute("stroke-dashoffset", (circ * (1 - p)).toFixed(2));
        core.setAttribute("r", holding ? "9" : "6");
        core.setAttribute("fill", holding ? "#fff5de" : "#ffdc95");
        box.classList.toggle("is-holding", holding);
        txt.textContent = holding ? "撑住，别睡过去" : "长按死抠墙砖，千万别闭眼！";
        sec.textContent = String(Math.max(0, Math.ceil(secLeft)));
      },
    };
  }

  /* ================= In-Film HUD ================= */
  renderHUD({ isChoiceActive, isQTEActive, paused, muted, rate, speedLocked, seekLocked }) {
    this.els.hudLayer.classList.remove("is-hidden");
    // Hide playback controls while choice or QTE is active
    const showPlayback = !isChoiceActive && !isQTEActive;
    const speeds = [1, 1.25, 1.5, 2];

    this.els.hudLayer.innerHTML = `
      <div class="hud-top-right">
        <button type="button" class="hud-chip" data-hud="storyline">故事线</button>
        <button type="button" class="hud-chip" data-hud="mute">${muted ? "静音" : "声音"}</button>
        <button type="button" class="hud-chip" data-hud="home">首页</button>
      </div>
      ${showPlayback ? `
        <div class="hud-bottom" id="hud-bottom">
          <div class="seekbar ${seekLocked ? "is-locked" : ""}" id="seekbar" role="slider" aria-label="播放进度">
            <div class="seekbar-track"><div class="seekbar-fill" id="seekbar-fill"></div></div>
            <div class="seekbar-thumb" id="seekbar-thumb"></div>
          </div>
          <div class="hud-controls-row">
            <div class="hud-left-controls">
              <button type="button" class="hud-play-btn" data-hud="toggle" aria-label="${paused ? "继续播放" : "暂停"}">${paused ? "▶" : "❚❚"}</button>
              <span class="hud-timecode" id="hud-timecode">0:00 / 0:00</span>
            </div>
            <div class="hud-right-controls">
              <div class="speed-group">
                ${speeds.map((sp) => `
                  <button type="button" class="speed-btn ${Math.abs(rate - sp) < 0.01 ? "is-active" : ""}"
                    data-speed="${sp}" ${speedLocked ? "disabled" : ""}>${sp}x</button>
                `).join("")}
              </div>
            </div>
          </div>
        </div>` : ""}
    `;

    this._hudEls = {
      seekbar: this.els.hudLayer.querySelector("#seekbar"),
      fill: this.els.hudLayer.querySelector("#seekbar-fill"),
      thumb: this.els.hudLayer.querySelector("#seekbar-thumb"),
      timecode: this.els.hudLayer.querySelector("#hud-timecode"),
    };

    this.els.hudLayer.querySelector('[data-hud="storyline"]').addEventListener("click", (e) => {
      e.stopPropagation();
      this.cb.onOpenStoryline();
    });
    this.els.hudLayer.querySelector('[data-hud="mute"]').addEventListener("click", (e) => {
      e.stopPropagation();
      this.cb.onToggleMute();
    });
    this.els.hudLayer.querySelector('[data-hud="home"]').addEventListener("click", (e) => {
      e.stopPropagation();
      this.cb.onGoHome();
    });

    const toggleBtn = this.els.hudLayer.querySelector('[data-hud="toggle"]');
    if (toggleBtn) {
      toggleBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.cb.onTogglePlay();
      });
    }

    this.els.hudLayer.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (btn.disabled) return;
        this.cb.onSetSpeed(Number(btn.getAttribute("data-speed")));
      });
    });

    if (this._hudEls.seekbar && !seekLocked) {
      const sb = this._hudEls.seekbar;
      const calcRatio = (clientX) => {
        const rect = sb.getBoundingClientRect();
        return Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      };
      sb.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        this.isScrubbing = true;
        try { sb.setPointerCapture(e.pointerId); } catch (_) {}
        const r = calcRatio(e.clientX);
        this.cb.onSeekRatio(r, true);
      });
      sb.addEventListener("pointermove", (e) => {
        if (!this.isScrubbing) return;
        const r = calcRatio(e.clientX);
        this.cb.onSeekRatio(r, true);
      });
      const endScrub = (e) => {
        if (!this.isScrubbing) return;
        this.isScrubbing = false;
        const r = calcRatio(e.clientX);
        this.cb.onSeekRatio(r, false);
      };
      sb.addEventListener("pointerup", endScrub);
      sb.addEventListener("pointercancel", endScrub);
    }

    this.els.hudLayer.classList.toggle("is-paused", Boolean(paused && showPlayback));
    this.els.subtitleLayer.classList.toggle("with-hud", Boolean(showPlayback && (this.hudVisible || paused)));
  }

  hideHUDPlayback() {
    const b = this.els.hudLayer.querySelector("#hud-bottom");
    if (b) b.remove();
    this.els.subtitleLayer.classList.remove("with-hud");
  }

  wakeHUD(keepOpen = false) {
    this.hudVisible = true;
    this.els.hudLayer.classList.add("is-visible");
    if (this.els.hudLayer.querySelector("#hud-bottom")) {
      this.els.subtitleLayer.classList.add("with-hud");
    }
    clearTimeout(this.hudTimer);
    if (!keepOpen) {
      this.hudTimer = setTimeout(() => {
        if (this.isScrubbing) return;
        this.hudVisible = false;
        this.els.hudLayer.classList.remove("is-visible");
        if (!this.els.hudLayer.classList.contains("is-paused")) {
          this.els.subtitleLayer.classList.remove("with-hud");
        }
      }, 2800);
    }
  }

  updateProgress(now, duration) {
    if (!this._hudEls || !this._hudEls.fill || duration <= 0) return;
    const pct = Math.max(0, Math.min(100, (now / duration) * 100));
    this._hudEls.fill.style.width = `${pct.toFixed(2)}%`;
    this._hudEls.thumb.style.left = `${pct.toFixed(2)}%`;
    this._hudEls.timecode.textContent = `${fmtTime(now)} / ${fmtTime(duration)}`;
  }

  /* ================= Ending / BE Verdict Cards ================= */
  showBEVerdict(spec, { onRewind, onStoryline, onEcho }) {
    this.clearQTE();
    this.hideChoice();
    this.els.hudLayer.classList.add("is-hidden");
    this.els.subtitleLayer.classList.add("is-hidden");
    this.els.lyricLayer.classList.add("is-hidden");
    this.els.endingLayer.classList.remove("is-hidden");

    const avatarSrc = assetUrl(`ui/cutouts/${spec.avatar || "tang_ao"}.webp`);
    this.els.endingLayer.innerHTML = `
      <img class="ending-waves-bg" src="${assetUrl("ui/ending_emblem_waves.webp")}" alt="" />
      <div class="ending-card-body">
        <div class="ending-code">${spec.code}</div>
        <div class="ending-title-row">
          <span class="ending-hairline"></span>
          <h1 class="ending-title">${spec.title}</h1>
          <span class="ending-hairline is-right"></span>
        </div>
        <p class="ending-verdict">${spec.verdict}</p>
        <button type="button" class="ending-echo-bar" data-end="echo">
          <img class="ending-echo-avatar" src="${avatarSrc}" alt="" />
          <span id="echo-label">聆听回响</span>
        </button>
        <p class="ending-echo-quote" id="echo-quote"></p>
        <div class="ending-actions">
          <button type="button" class="ending-bronze-btn" data-end="rewind">${spec.rewindLabel}</button>
          <button type="button" class="ending-bronze-btn" data-end="storyline">故事线</button>
        </div>
      </div>
    `;

    this.els.endingLayer.querySelector('[data-end="rewind"]').addEventListener("click", () => onRewind());
    this.els.endingLayer.querySelector('[data-end="storyline"]').addEventListener("click", () => onStoryline());
    const echoBtn = this.els.endingLayer.querySelector('[data-end="echo"]');
    const echoQuote = this.els.endingLayer.querySelector("#echo-quote");
    echoBtn.addEventListener("click", () => {
      echoQuote.textContent = `「${spec.speaker}」：${spec.line}`;
      onEcho(spec);
    });
  }

  showPrologueEnding(settlement, { onStoryline, onReplay, onHome }) {
    this.clearQTE();
    this.hideChoice();
    this.els.hudLayer.classList.add("is-hidden");
    this.els.subtitleLayer.classList.add("is-hidden");
    this.els.lyricLayer.classList.add("is-hidden");
    this.els.endingLayer.classList.remove("is-hidden");

    this.els.endingLayer.innerHTML = `
      <img class="ending-waves-bg" src="${assetUrl("ui/ending_emblem_waves.webp")}" alt="" />
      <div class="ending-card-body">
        <div class="ending-code">镜花缘 · 序章终局</div>
        <div class="ending-title-row">
          <span class="ending-hairline"></span>
          <h1 class="ending-title">${settlement.stamp}</h1>
          <span class="ending-hairline is-right"></span>
        </div>
        <div class="settlement-stamp">${settlement.subtitle}</div>
        <p class="ending-verdict">${settlement.colophon}</p>
        <div class="settlement-views">
          ${settlement.views.map((v) => `
            <div class="settlement-view-card">
              <div class="settlement-speaker">${v.speaker}</div>
              <div class="settlement-quote">「${v.quote}」</div>
            </div>
          `).join("")}
        </div>
        <ul class="settlement-traces">
          ${settlement.traces.map((t) => `<li>· ${t}</li>`).join("")}
        </ul>
        <div class="ending-actions">
          <button type="button" class="ending-bronze-btn" data-end="storyline">故事线</button>
          <button type="button" class="ending-bronze-btn" data-end="replay">重玩序章</button>
          <button type="button" class="ending-secondary-btn" data-end="home">返回首页</button>
        </div>
      </div>
    `;

    this.els.endingLayer.querySelector('[data-end="storyline"]').addEventListener("click", () => onStoryline());
    this.els.endingLayer.querySelector('[data-end="replay"]').addEventListener("click", () => onReplay());
    this.els.endingLayer.querySelector('[data-end="home"]').addEventListener("click", () => onHome());
  }

  hideEnding() {
    this.els.endingLayer.classList.add("is-hidden");
    this.els.endingLayer.innerHTML = "";
  }

  /* ================= Storyline Modal ================= */
  openStoryline(currentNode, onJump, onClose) {
    this.els.storylineLayer.classList.remove("is-hidden");
    const activeTab = STORYLINE_TABS.find((t) => t.id === this.storyTab) || STORYLINE_TABS[0];

    this.els.storylineLayer.innerHTML = `
      <div class="storyline-header">
        <div class="storyline-tabs">
          ${STORYLINE_TABS.map((t) => `
            <button type="button" class="storyline-tab ${t.id === activeTab.id ? "is-active" : ""}" data-tab="${t.id}">${t.label}</button>
          `).join("")}
        </div>
        <button type="button" class="storyline-close" data-act="close">关闭</button>
      </div>
      <div class="storyline-grid">
        ${activeTab.cards.map((card, cIdx) => `
          <div class="story-card ${card.jump.node === currentNode ? "is-current" : ""}">
            <div class="story-card-head">
              <div class="story-card-title">${card.title}</div>
              <button type="button" class="story-jump-btn" data-jump-card="${cIdx}">前往</button>
            </div>
            ${card.note ? `<div class="story-card-note">${card.note}</div>` : ""}
            ${card.options ? `
              <div class="story-sub-list">
                ${card.options.map((opt, oIdx) => `
                  <button type="button" class="story-opt-btn ${opt.ending ? "is-dead" : ""}" data-jump-opt="${cIdx}:${oIdx}">
                    <span>${opt.label}</span>
                    ${opt.ending ? `<span class="story-end-tag">${opt.ending}</span>` : ""}
                  </button>
                `).join("")}
              </div>` : ""}
          </div>
        `).join("")}
      </div>
    `;

    this.els.storylineLayer.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.storyTab = btn.getAttribute("data-tab");
        this.openStoryline(currentNode, onJump, onClose);
      });
    });
    this.els.storylineLayer.querySelector('[data-act="close"]').addEventListener("click", () => onClose());
    this.els.storylineLayer.querySelectorAll("[data-jump-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const card = activeTab.cards[Number(btn.getAttribute("data-jump-card"))];
        onJump(card.jump);
      });
    });
    this.els.storylineLayer.querySelectorAll("[data-jump-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [ci, oi] = btn.getAttribute("data-jump-opt").split(":").map(Number);
        const opt = activeTab.cards[ci].options[oi];
        onJump(opt.jump);
      });
    });
  }

  closeStoryline() {
    this.els.storylineLayer.classList.add("is-hidden");
    this.els.storylineLayer.innerHTML = "";
  }
}
