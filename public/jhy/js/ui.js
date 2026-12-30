/**
 * 《镜花缘 · 序章》界面控制器
 */

import { STORYLINE_TABS } from "./story.js?v=title31";
import { assetUrl } from "./media.js?v=cold25";

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// 只在通用开释卡沿用玩家走得到的选择。两张指定结局的子卡仍按原预设跳转。
function releaseJump(jump, answers) {
  const next = { ...jump.answers };
  for (const key of ["S01-Q1", "S01-Q2", "S01-Q3"]) {
    if ([0, 1, 2].includes(answers[key])) next[key] = answers[key];
  }
  const gate = answers["S02-Q1"];
  if ([0, 1, 3].includes(gate)) next["S02-Q1"] = gate;
  // 抗旨、画押、扑信、昏睡、踢饼均到不了面前，不能带入旧周目的吃面答案。
  const reachedSoup = (gate == null || [0, 1, 3].includes(gate)) &&
    ["S02-Q2", "S02-L1", "S02-Q2b"].every(k => answers[k] == null || answers[k] === next[k]);
  if (reachedSoup && [0, 1].includes(answers["S02-Q2c"])) next["S02-Q2c"] = answers["S02-Q2c"];
  return { ...jump, answers: next };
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

    const startLabel = ready ? (hasProgress ? "继续入戏" : "入席") : "载入中";
    const home = this.els.homeLayer;
    home.innerHTML = `
      <div class="home-top">
        <img class="home-title-img" src="${assetUrl("ui/title_logo.webp")}" alt="镜花缘" />
        <div class="home-nav">
          <button type="button" class="home-link" data-act="storyline">故事线</button>
          <button type="button" class="home-link" data-act="sound"><span></span></button>
          <input class="home-volume" type="range" min="0" max="100" aria-label="首页配乐音量" />
        </div>
      </div>
      <div class="home-bottom">
        <details class="home-chapters">
          <summary>选择场次</summary>
          <div class="chapter-list">${STORYLINE_TABS.map(t =>
            `<button type="button" data-scene="${t.id}">${t.label}</button>`).join("")}</div>
        </details>
        <div class="home-cta-group">
          <div class="home-subtitle">序章 · 洛城春宴</div>
          <button type="button" class="home-start-btn" data-act="start" ${ready ? "" : "disabled"}>${startLabel}</button>
          ${hasProgress ? '<button type="button" class="home-restart" data-act="restart">从头开始</button>' : ""}
        </div>
      </div>`;
    const picker = home.querySelector("details");
    home.onclick = (event) => {
      const scene = event.target.closest("[data-scene]")?.dataset.scene;
      if (!event.target.closest("summary")) picker.open = false;
      if (scene) {
        this.storyTab = scene;
        this.cb.onOpenStoryline();
      }
    };
    home.onkeydown = (event) => {
      if (event.key === "Escape" && picker.open) {
        picker.open = false;
        picker.querySelector("summary").focus();
      }
    };
    home.querySelector(".home-volume").oninput = (e) => this.cb.onHomeVolume(Number(e.target.value) / 100);
    home.querySelector('[data-act="start"]').onclick = () => this.cb.onStart();
    home.querySelector('[data-act="storyline"]').onclick = () => {
      this.storyTab = "";
      this.cb.onOpenStoryline();
    };
    home.querySelector('[data-act="sound"]').onclick = () => this.cb.onToggleMute();
    home.querySelector('[data-act="restart"]')?.addEventListener("click", () => this.cb.onRestart());
    this.updateHomeSound(false, muted, 1);
  }

  updateHomeSound(playing, muted, level) {
    const button = this.els.homeLayer.querySelector('[data-act="sound"]');
    if (!button) return;
    button.setAttribute("aria-pressed", String(playing));
    button.querySelector("span").textContent = playing ? "关闭声音" : "开启声音";
    const control = this.els.homeLayer.querySelector(".home-volume");
    control.value = Math.round(level * 100);
    control.classList.toggle("muted", muted);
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
      // 有停顿的心声仍共用一条时码。窄屏让短尾句随逗号换行，避免只剩句末一字。
      const boundary = clean.lastIndexOf("，") + 1;
      if (clean.startsWith("（") && clean.includes("……") && boundary && clean.length - boundary <= 9) {
        const tail = document.createElement("span");
        tail.style.whiteSpace = "nowrap";
        tail.textContent = clean.slice(boundary);
        this.els.subtitleText.replaceChildren(clean.slice(0, boundary), tail);
      } else {
        this.els.subtitleText.textContent = clean;
      }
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
    this.els.choiceLayer.classList.toggle("is-timed", hasTimer);
    this.els.choiceLayer.style.setProperty("--heat", "0");
    this.els.choiceLayer.style.setProperty("--letters", Math.max(...question.options.map(o => [...o.label].length)));
    this.els.choiceLayer.innerHTML = `
      ${hasTimer ? `
        <div class="choice-timer-wrap">
          <div class="choice-timer-track"><div class="choice-timer-fill" id="choice-timer-fill"></div></div>
          <div class="choice-timer-sec">剩余<strong id="choice-timer-sec">${Math.ceil(question.limit)}</strong>秒</div>
        </div>` : ""}
      <div class="choice-question">${question.title}</div>
      <div class="choice-options">
        ${question.options.map((opt, idx) => `
          <button type="button" class="choice-btn" data-choice-idx="${idx}"><span>${opt.label}</span></button>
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
    const urgency = Math.min(1, Math.max(0, (3.5 - remaining) / 1.5));
    this.els.choiceLayer.style.setProperty("--heat", urgency.toFixed(2));
    this._choiceEls.fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    this._choiceEls.sec.textContent = String(Math.max(0, Math.ceil(remaining)));
  }

  flashChoice(index) {
    const btn = this.els.choiceLayer.querySelector('[data-choice-idx="' + index + '"]');
    if (!btn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const flash = btn.cloneNode(true);
    const r = btn.getBoundingClientRect();
    flash.removeAttribute("data-choice-idx");
    flash.inert = true;
    flash.classList.add("choice-flash");
    Object.assign(flash.style, {top: r.top + "px", left: r.left + "px", width: r.width + "px",
      height: r.height + "px", fontSize: getComputedStyle(btn).fontSize});
    document.body.append(flash);
    setTimeout(() => flash.remove(), 185);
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
          <span id="echo-label">${spec.echoAudio ? "聆听回响" : "查看回响"}</span>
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
    const layer = this.els.storylineLayer;
    const { screen, answers, time, saved } = this.storyContext;
    const fromHome = screen === "home";
    const node = fromHome ? saved : currentNode;
    const tabs = STORYLINE_TABS;
    const live = tabs.find(t => t.cards.some(c => c.jump.node === node)) ||
      tabs.find(t => t.cards.some(c => c.options?.some(o => o.jump.node === node))) || tabs[0];
    if (layer.classList.contains("is-hidden")) {
      this.storyTrigger = document.activeElement;
      if (!fromHome || !this.storyTab) this.storyTab = screen === "ending" ? tabs[0].id : live.id;
      this.els.homeLayer.inert = this.els.filmBox.inert = true;
    }
    layer.classList.remove("is-hidden");
    const tab = tabs.find(t => t.id === this.storyTab) || tabs[0];
    const offset = tabs.slice(0, tabs.indexOf(tab)).reduce((n,t) => n + t.cards.length, 0);
    let here = -1;
    // These keys describe the choice itself. Earlier answers inside a jump
    // are just a preset for replay and can differ from this player's route.
    const decision = { s01q1: "S01-Q1", s01q2: "S01-Q2", s01q3: "S01-Q3",
      s02q1: "S02-Q1", s02q2: "S02-Q2", wall: "S02-L1", s02q2b: "S02-Q2b",
      s02q2c: "S02-Q2c", s02q3: "S02-Q3", release: "S01-Q3" };
    const endNodes = ["s02_AC", "s02_sign", "s02_cage", "s02_gripF", "s02_cakeK_CN", "s02_CA", "s02_CB", "s02_seal_chain"];
    const still = (n) => `<span class="route-frame"><span class="route-still" style="background-position:${n % 5 * 25}% ${Math.floor(n / 5) * 25}%"></span></span>`;
    tab.cards.forEach((card,i) => {
      if ((card.jump.node === node && (card.jump.start || 0) <= (fromHome ? 0 : time)) ||
          card.options?.some(o => o.jump.node === node)) here = i;
    });
    const waves = [-.16, .12, -.10, .16, -.08, .10];
    const dots = tab.cards.map((card,i) => {
      const options = card.options || [];
      const dy = options.length ? 0 : waves[i % waves.length] * 42;
      const key = decision[card.id];
      const marked = options.findIndex(opt => key && answers[key] != null &&
        (card.id === "release" ? Boolean(opt.ending) === (answers[key] === 0) : answers[key] === opt.jump.answers[key]));
      const art = i + offset;
      return `
        <div class="story-step" style="--dy:${dy}%">
          <button type="button" class="story-card${i === here ? " is-current" : ""}" data-jump-card="${i}"
                  title="${card.note || card.title}" aria-label="前往${card.title}，${card.note || ""}">
            ${still(art)}
            <span class="story-card-title">${card.title}</span>
          </button>
          ${options.length ? `<div class="story-sub-list${options.some(o=>o.ending) ? " has-end" : ""}">
            ${options.map((opt,k) => `
              <button type="button" class="story-opt-btn${opt.ending ? " is-dead" : ""}"
                      aria-current="${k === marked}" data-jump-opt="${i}:${k}">
                <span>${opt.label}</span>${opt.ending ? `<span class="story-end-tag">
                  ${still(17 + endNodes.indexOf(opt.jump.node))}<span class="story-card-title">${opt.ending}</span>
                </span>` : ""}
              </button>`).join("")}
          </div>` : ""}
        </div>`;
    }).join("");
    layer.innerHTML = `
      <header class="storyline-header">
        <button type="button" class="storyline-close" data-act="close" aria-label="返回">←</button>
        <h2>故事线 · 序章</h2>
        <div class="storyline-tabs">${tabs.map(t => `
          <button type="button" class="storyline-tab" aria-pressed="${t === tab}" data-tab="${t.id}">${t.label}</button>`).join("")}
        </div>
      </header>
      <div class="storyline-grid" tabindex="0" aria-label="故事路线">
        <div class="story-scroll"><svg class="story-wire" aria-hidden="true"></svg>${dots}</div>
      </div>
      <footer class="storyline-footer">
        <button type="button" data-pan="-1" aria-label="向前看">←</button>
        <button type="button" data-pan="1" aria-label="向后看">→</button>
        <button type="button" class="route-continue" data-act="resume">${fromHome && !saved ? "入席" : screen === "ending" ? "返回结局" : "继续游戏"}</button>
      </footer>`;
    const grid = layer.querySelector(".storyline-grid");
    const track = layer.querySelector(".story-scroll");
    const pan = (dir) => grid.scrollBy({left: dir * grid.clientWidth * .75, behavior:
      matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
    const syncEnds = () => {
      const room = grid.scrollWidth - grid.clientWidth;
      layer.querySelectorAll("[data-pan]").forEach(b => {
        b.hidden = room < 2;
        b.disabled = b.dataset.pan === "-1" ? grid.scrollLeft < 2 : grid.scrollLeft >= room - 2;
      });
    };
    grid.onscroll = syncEnds;
    grid.onwheel = e => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || grid.scrollWidth <= grid.clientWidth) return;
      e.preventDefault();
      grid.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 22 : 1);
    };
    this.mapObserver?.disconnect();
    this.mapObserver = new ResizeObserver(() => { this.connectRoutes(track); syncEnds(); });
    this.mapObserver.observe(track);
    this.mapObserver.observe(grid);
    layer.onclick = (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      const { tab: newTab, jumpCard, jumpOpt, act, pan: direction } = button.dataset;
      if (newTab) {
        this.storyTab = newTab;
        this.openStoryline(currentNode, onJump, onClose);
        layer.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      } else if (jumpCard != null) {
        const card = tab.cards[Number(jumpCard)];
        onJump(card.id === "release" ? releaseJump(card.jump, answers) : card.jump);
      } else if (jumpOpt != null) {
        const [i,k] = jumpOpt.split(":").map(Number);
        onJump(tab.cards[i].options[k].jump);
      } else if (direction) pan(Number(direction));
      else if (act === "resume" && fromHome) { onClose(); this.cb.onStart(); }
      else onClose();
    };
    layer.onkeydown = (event) => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        pan(event.key === "ArrowRight" ? 1 : -1);
      }
    };
    const current = layer.querySelector(".is-current");
    if (current) grid.scrollLeft = current.parentElement.offsetLeft - grid.clientWidth * .18;
    grid.focus({ preventScroll: true });
    syncEnds();
  }

  connectRoutes(track) {
    const svg = track.querySelector("svg");
    const origin = track.getBoundingClientRect();
    const position = (element, end) => {
      const r = element.getBoundingClientRect();
      return [(end ? r.right : r.left) - origin.x, r.top - origin.y + r.height / 2];
    };
    const paths = [];
    const link = (a,b,style) => {
      const [x,y] = position(a,true), [u,v] = position(b,false);
      const dx = (u-x) * .54;
      paths.push(`<path class="${style}" d="M${x} ${y} C${x+dx} ${y} ${u-dx} ${v} ${u} ${v}"/>`);
    };
    const steps = [...track.querySelectorAll(".story-step")];
    steps.forEach((step,i) => {
      const frame = step.querySelector(".route-frame");
      const next = steps[i+1]?.querySelector(".route-frame");
      const options = step.querySelectorAll("[data-jump-opt]");
      if (next && !options.length) link(frame,next,"lit");
      for (const btn of options) {
        const dead = btn.classList.contains("is-dead");
        const style = dead ? "spur" : btn.ariaCurrent === "true" ? "lit" : "";
        link(frame,btn,style);
        const spur = btn.querySelector(".story-end-tag .route-frame");
        if (spur?.offsetWidth) link(btn,spur,"spur");
        if (!dead && next) link(btn,next,style);
      }
    });
    svg.innerHTML = paths.join("");
  }

  closeStoryline() {
    this.mapObserver?.disconnect();
    const layer = this.els.storylineLayer;
    layer.classList.add("is-hidden");
    layer.innerHTML = "";
    layer.onclick = layer.onkeydown = null;
    this.els.homeLayer.inert = this.els.filmBox.inert = false;
    this.storyTrigger?.focus?.({preventScroll:true});
    this.storyTrigger = null;
    this.storyTab = "";
  }
}
