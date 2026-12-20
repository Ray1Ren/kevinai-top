/**
 * High-fidelity UI renderers ported 1:1 from Mac 109:
 * Threshold.swift, Stage.swift, Film.swift, Blossom.swift, Touch.swift,
 * BranchMap.swift, Library.swift, Archive.swift, Preferences.swift,
 * FilmSpeed.swift, Scrubber.swift, Sailing.swift.
 */
import {
  COLORS,
  blendRect,
  drawAlbumMount,
  drawBloom,
  drawCaption,
  drawCornerMedallion,
  drawFilament,
  drawGlow,
  drawJourneyBead,
  drawJourneyFrame,
  drawJourneyRoute,
  drawJourneySky,
  drawLuoBackdrop,
  drawLuoFlower,
  drawOrnament,
  drawOval,
  drawPicture,
  drawRibbon,
  drawSailing,
  drawScrollChoice,
  drawSpark,
  drawSpringSymbol,
  drawTextLine,
  drawTouchSeal,
  drawVoyage,
  fitRect,
  kaiFont,
  measureTracked,
  pathCutCorners,
  pathFolio,
  pathJourneyWindow,
  setupHiDPI,
  smoothstep,
} from "./gfx.js";
import { SPEED_RATES, formatSlotDate } from "./store.js";
import { SceneClock, Timeline, entryKey } from "./story.js";
import { assetUrl } from "./media.js?v=20261221b";

export const TABS = ["path", "book", "people", "star", "save"];

export function createCanvasBtn(parent, opts) {
  const { id, label, x, y, w, h, paint, onClick, disabled = false, tooltip = "", onHover = null } = opts;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "jhy-btn";
  btn.dataset.id = id;
  btn.setAttribute("aria-label", label);
  if (tooltip) btn.title = tooltip;
  btn.disabled = disabled;
  btn.style.left = `${x}px`;
  btn.style.top = `${y}px`;
  btn.style.width = `${Math.max(1, w)}px`;
  btn.style.height = `${Math.max(1, h)}px`;

  const canvas = document.createElement("canvas");
  btn.appendChild(canvas);

  const state = { hover: false, down: false, focus: false };
  const redraw = () => {
    const ctx = setupHiDPI(canvas, w, h);
    paint(ctx, w, h, {
      hi: !btn.disabled && (state.hover || state.down || state.focus || Boolean(opts.active)),
      hover: state.hover,
      down: state.down,
      focus: state.focus,
      disabled: btn.disabled,
    });
  };

  btn.addEventListener("pointerenter", () => {
    state.hover = true;
    redraw();
    if (onHover) onHover(true);
  });
  btn.addEventListener("pointerleave", () => {
    state.hover = false;
    state.down = false;
    redraw();
    if (onHover) onHover(false);
  });
  btn.addEventListener("pointerdown", () => {
    state.down = true;
    redraw();
  });
  btn.addEventListener("pointerup", () => {
    state.down = false;
    redraw();
  });
  btn.addEventListener("focus", () => {
    state.focus = true;
    redraw();
  });
  btn.addEventListener("blur", () => {
    state.focus = false;
    redraw();
  });
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (!btn.disabled && onClick) onClick(e);
  });

  btn._redraw = redraw;
  btn._state = state;
  redraw();
  parent.appendChild(btn);
  return btn;
}

export function drawOutlineButton(ctx, w, h, name, size, hi, primary = false, symbol = "", assets = null) {
  const c = Math.min(10, h / 5);
  pathCutCorners(ctx, 1, 1, w - 2, h - 2, c);
  const g = ctx.createLinearGradient(0, 0, w, h * 0.25);
  if (primary) {
    g.addColorStop(0, "#e0b26f");
    g.addColorStop(1, hi ? "#ffefc0" : "#f7d99d");
  } else if (hi) {
    g.addColorStop(0, "rgba(159,56,35,0.98)");
    g.addColorStop(1, "rgba(175,86,44,0.98)");
  } else {
    g.addColorStop(0, "rgba(11,25,26,0.95)");
    g.addColorStop(1, "rgba(38,57,49,0.94)");
  }
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = hi ? COLORS.gold : "rgba(218,181,118,0.83)";
  ctx.lineWidth = hi ? 1.55 : 1;
  ctx.stroke();

  if (primary) {
    pathCutCorners(ctx, 4, 4, w - 8, h - 8, Math.min(8, h / 6));
    ctx.strokeStyle = "rgba(104,64,32,0.78)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  const fg = primary ? "#392512" : hi ? "#ffde93" : COLORS.paper;
  const pad = symbol ? size * 1.65 : 0;
  if (symbol && assets) {
    drawSpringSymbol(ctx, assets, symbol, size * 1.34, h / 2, size, fg, hi);
  }
  const fs = Math.min(size, (w - pad - 16) / Math.max(1, name.length) / (primary ? 1.15 : 1));
  drawTextLine(ctx, name, pad, 0, w - pad - 3, h, fs, fg, "center", primary ? fs * 0.14 : 0);
}

/* =========================== HOME SCREEN (Threshold.swift) =========================== */

function drawSpringRuled(ctx, ox, oy, width, s, on) {
  ctx.save();
  ctx.translate(ox, oy);
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.moveTo(0, -9 * s);
    const h = i === 0 ? 15 : -7;
    ctx.bezierCurveTo(width * 0.18, h * s, width * 0.61, -h * 0.54 * s, width, -6 * s);
    ctx.lineWidth = (i === 0 ? 1 : 0.75) * s;
    ctx.strokeStyle = `rgba(237,192,125,${on ? 0.93 : i === 0 ? 0.68 : 0.31})`;
    ctx.stroke();
  }
  drawSpark(ctx, width * 0.11, -2 * s, 4.3 * s, "#ffecc2");
  for (let i = 0; i <= 6; i++) {
    const x = width * (0.5 + 0.065 * i);
    const d = (i === 4 ? 1.6 : 0.75) * s;
    ctx.fillStyle = "rgba(255,236,194,0.72)";
    ctx.beginPath();
    ctx.arc(x, (4.5 - 0.18 * i * i) * s, d / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnterBtn(ctx, assets, w, h, name, hi) {
  const s = w / 274;
  const bx = 7 * s, by = 6 * s, bw = w - 14 * s, bh = h - 12 * s;
  ctx.save();
  pathFolio(ctx, bx, by, bw, bh, 26 * s);
  ctx.save();
  ctx.shadowBlur = s * (hi ? 14 : 6);
  ctx.shadowColor = hi ? "rgba(228,170,77,0.95)" : "#210f06";
  ctx.fillStyle = "#602716";
  ctx.fill();
  ctx.restore();

  ctx.save();
  pathFolio(ctx, bx, by, bw, bh, 26 * s);
  ctx.clip();
  const g = ctx.createLinearGradient(bx, by, bx + bw, by + bh * 0.2);
  g.addColorStop(0, "#562719");
  g.addColorStop(0.35, "#a84223");
  g.addColorStop(0.7, "#812717");
  g.addColorStop(1, "#341c14");
  ctx.fillStyle = g;
  ctx.fillRect(bx, by, bw, bh);
  const silk = assets.getPlate("travel-silk");
  if (silk) {
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = 0.6;
    drawPicture(ctx, silk, bx, by, bw, bh, true);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }
  if (hi) {
    ctx.fillStyle = "rgba(255,188,103,0.17)";
    ctx.fillRect(bx, by, bw, bh);
  }
  ctx.restore();

  pathFolio(ctx, bx, by, bw, bh, 26 * s);
  ctx.strokeStyle = "#ffecc2";
  ctx.lineWidth = 1.4 * s;
  ctx.stroke();

  pathFolio(ctx, bx + 4 * s, by + 4 * s, bw - 8 * s, bh - 8 * s, 22 * s);
  ctx.strokeStyle = "rgba(237,192,125,0.84)";
  ctx.lineWidth = 0.85 * s;
  ctx.stroke();

  for (const side of [-1, 1]) {
    const fx = w / 2 + side * 111 * s;
    drawVoyage(ctx, assets, "flower", fx, h / 2, 23 * s, hi);
    drawSpark(ctx, fx - side * 18 * s, h / 2, 3 * s, "#ffecc2");
  }
  drawTextLine(ctx, name, bx, by, bw, bh, (name.length > 2 ? 29 : 33) * s, hi ? "#ffffff" : "#ffecc2", "center", 6 * s, true);
  ctx.restore();
}

export function renderHome(game, container, box) {
  const s = box.w / 1280;
  const compact = box.w < 640;
  const cs = compact ? Math.max(0.48, s) : Math.max(0.81, s);
  const topToolsH = compact ? Math.max(28, 56 * cs) : Math.max(44, 56 * cs);
  const chapter = game.currentChapter;
  const db = game.store.db;
  const unread = game.unreadTabs;
  const titles = game.tabTitles;

  // Background vignette + Nameplate + Chapter label
  const bgCanvas = document.createElement("canvas");
  bgCanvas.className = "jhy-canvas-layer";
  container.appendChild(bgCanvas);
  const ctx = setupHiDPI(bgCanvas, box.w, box.h);

  blendRect(ctx, 0, 0, 555 * s, box.h, "rgba(15,11,8,0.86)", "rgba(16,7,5,0)", true);
  blendRect(ctx, 0, 0, box.w, 112 * s, "rgba(23,15,9,0.44)", "rgba(17,9,6,0)");
  blendRect(ctx, 0, 514 * s, box.w, 206 * s, "rgba(8,11,6,0)", "rgba(9,9,6,0.45)");
  blendRect(ctx, 888 * s, 0, 392 * s, box.h, "rgba(18,13,8,0)", "rgba(18,13,8,0.48)", true);

  const np = game.assets.ui.nameplate;
  if (np && np.complete && np.naturalWidth) {
    ctx.save();
    ctx.shadowOffsetY = 2 * s;
    ctx.shadowBlur = 5 * s;
    ctx.shadowColor = "#17110a";
    drawPicture(ctx, np, 46 * s, 17 * s, 365 * s, 178 * s, false);
    ctx.restore();
  } else {
    drawTextLine(ctx, "镜花缘", 46 * s, 26 * s, 320 * s, 120 * s, 84 * s, COLORS.gold, "left", 6 * s, true);
  }

  ctx.save();
  ctx.shadowColor = "#180c06";
  ctx.shadowBlur = 5 * s;
  drawTextLine(ctx, `${chapter.number} · ${chapter.title}`, 934 * s, 508 * s, 322 * s, 57 * s, 23 * s, COLORS.paper, "center", 2 * s);
  ctx.restore();

  // Left navigation items
  ["path", "people", "book", "star"].forEach((key, i) => {
    const name = titles[key];
    const hasDot = unread.has(key);
    createCanvasBtn(container, {
      id: key,
      label: name,
      x: 43 * s,
      y: (213 + i * 83) * s,
      w: 293 * s,
      h: 78 * s,
      onClick: () => game.show({ type: "list", tab: key }),
      paint: (c, w, h, { hi }) => {
        if (hi) blendRect(c, 0, 0, w, h, "rgba(237,181,84,0.21)", "rgba(198,148,74,0)", true);
        const y = h / 2 - 4 * s;
        c.save();
        c.shadowOffsetY = 1.5 * s;
        c.shadowBlur = 4 * s;
        c.shadowColor = "rgba(12,9,6,0.95)";
        drawSpringSymbol(c, game.assets, key, 43 * s, y, key === "star" ? 36 * s : 45 * s, "#edc07d", hi);
        c.restore();
        if (hasDot) drawVoyage(c, game.assets, "flower", 62 * s, y - 18 * s, 15 * s, true);
        drawTextLine(c, name, 89 * s, y - 24 * s, 174 * s, 48 * s, (hi ? 35 : 33) * s, hi ? COLORS.ivory : "#ffecc2", "left", (name.length === 2 ? 12 : 4) * s, true);
        drawSpringRuled(c, 9 * s, h - 8 * s, 257 * s, s, hi);
        if (hi) drawSpark(c, w - 33 * s, y, 6 * s, "#ffecc2");
      },
    });
  });

  // Top-right save & settings medallions
  ["save", "settings"].forEach((key, i) => {
    const name = key === "save" ? "存档" : "设置";
    const x = box.w - 18 * cs - topToolsH - (1 - i) * (topToolsH + 12 * cs);
    const y = box.h * 0.023;
    createCanvasBtn(container, {
      id: key,
      label: name,
      tooltip: name,
      x,
      y,
      w: topToolsH,
      h: topToolsH,
      onClick: () => (key === "save" ? game.show({ type: "list", tab: "save" }) : game.openSettings()),
      paint: (c, w, h, { hi }) => drawCornerMedallion(c, game.assets, w, h, name, hi),
    });
  });

  // Begin / Continue / Review Journey primary button
  const auto = db.auto;
  const playLabel = auto ? (auto.done ? "回看历程" : game.story.text("title.continue", "继续入戏")) : game.story.text("title.enter", "入席");
  createCanvasBtn(container, {
    id: "begin",
    label: playLabel,
    x: 958 * s,
    y: 565 * s,
    w: 274 * s,
    h: 85 * s,
    onClick: () => game.beginFromTitle(),
    paint: (c, w, h, { hi }) => drawEnterBtn(c, game.assets, w, h, playLabel, hi),
  });

  if (auto) {
    const resetLabel = game.story.text("title.reset", "从头开始");
    createCanvasBtn(container, {
      id: "again",
      label: resetLabel,
      x: 1000 * s,
      y: 649 * s,
      w: 190 * s,
      h: 59 * s,
      onClick: () => game.show({ type: "confirm", action: { kind: "restart" } }),
      paint: (c, w, h, { hi }) => drawTextLine(c, resetLabel, 0, 0, w, h, Math.max(14, 18 * s), hi ? "#ffffff" : COLORS.gold, "center", 3 * s, true),
    });
  }

  // Bottom-left Chapter badge + 12-dot progress
  const count = auto ? (auto.done ? 12 : new SceneClock(new Timeline(game.story, auto)).current.index + 1) : 0;
  createCanvasBtn(container, {
    id: "chapters",
    label: `章节，本章历程 ${count} / 12`,
    x: 42 * s,
    y: 598 * s,
    w: 330 * s,
    h: 90 * s,
    onClick: () => {
      game.catalogOpen = true;
      game.render();
    },
    paint: (c, w, h, { hi }) => {
      const y = h / 2;
      pathFolio(c, 7 * s, y - 31 * s, 72 * s, 62 * s, 13 * s);
      c.fillStyle = hi ? "#a84f31" : "#722719";
      c.fill();
      c.strokeStyle = "#edc07d";
      c.lineWidth = s;
      c.stroke();
      drawTextLine(c, "章节", 7 * s, y - 31 * s, 72 * s, 62 * s, 21 * s, COLORS.paper);

      const lead = 101 * s;
      const end = w - 12 * s;
      const dy = y + 13 * s;
      c.fillStyle = "rgba(245,223,163,0.41)";
      c.fillRect(lead, dy, end - lead, s);
      for (let j = 0; j < 12; j++) {
        const ax = lead + ((end - lead) * j) / 11;
        drawSpark(c, ax, dy, (j < count ? 4.0 : 2.6) * s, j < count ? COLORS.gold : "rgba(218,205,180,0.52)");
      }
      const countStr = `本章历程 ${count} / 12`;
      const countFont = Math.max(8, Math.min(17 * s, (end - lead) / 9.2));
      drawTextLine(c, countStr, lead, y - 24 * s, end - lead + 12 * s, 27 * s, countFont, COLORS.paper, "left", s * 0.5, true);
    },
  });

  // Chapter catalog modal if open
  if (game.catalogOpen && !game.sheet) {
    renderCatalogOverlay(game, container, box);
  }
}

function renderCatalogOverlay(game, container, box) {
  const s = box.w / 1280;
  const veil = document.createElement("div");
  veil.style.cssText = "position:absolute;inset:0;z-index:40;";
  const c = document.createElement("canvas");
  c.className = "jhy-canvas-layer";
  veil.appendChild(c);
  const ctx = setupHiDPI(c, box.w, box.h);

  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(0, 0, box.w, box.h);
  const silk = game.assets.getPlate("travel-silk");
  if (silk) drawPicture(ctx, silk, 0, 0, box.w, box.h, true);
  blendRect(ctx, 0, 0, box.w, box.h, "rgba(8,35,29,0.62)", "rgba(4,28,24,0.84)");
  drawOrnament(ctx, box.w / 2, box.h / 2 - 139 * s, s);
  drawTextLine(ctx, "章节", 100 * s, 115 * s, 1080 * s, 74 * s, 39 * s, COLORS.gold, "center", 8 * s);

  const close = () => {
    game.catalogOpen = false;
    game.render();
  };
  veil.addEventListener("click", close);

  createCanvasBtn(veil, {
    id: "dismissChapters",
    label: "返回",
    x: 42 * s,
    y: 23 * s,
    w: 130 * s,
    h: 68 * s,
    onClick: close,
    paint: (g, w, h, { hi }) => drawOutlineButton(g, w, h, "返回", 20 * s, hi, false, "back", game.assets),
  });

  const ch = game.currentChapter;
  const poster = game.assets.getChapterPoster(ch.id, ch.poster);
  createCanvasBtn(veil, {
    id: "chapter0",
    label: ch.title,
    x: 392 * s,
    y: 235 * s,
    w: 496 * s,
    h: 276 * s,
    onClick: close,
    paint: (g, w, h, { hi }) => {
      if (poster) drawPicture(g, poster, 0, 0, w, h, true);
      else {
        g.fillStyle = COLORS.ink;
        g.fillRect(0, 0, w, h);
      }
      blendRect(g, 0, 0, w, h, "rgba(8,6,6,0)", "rgba(23,13,9,0.84)");
      g.strokeStyle = hi ? COLORS.ivory : COLORS.gold;
      g.lineWidth = 2 * s;
      g.strokeRect(1, 1, w - 2, h - 2);
      drawTextLine(g, `${ch.number} · ${ch.title}`, 0, h - 74 * s, w, 66 * s, 28 * s, COLORS.paper, "center", 3 * s, true);
    },
  });

  createCanvasBtn(veil, {
    id: "chapterHistory",
    label: "查看历程",
    x: 525 * s,
    y: 556 * s,
    w: 230 * s,
    h: 63 * s,
    onClick: () => {
      game.catalogOpen = false;
      game.show({ type: "list", tab: "path" });
    },
    paint: (g, w, h, { hi }) => drawOutlineButton(g, w, h, "查看历程", 21 * s, hi, false, "path", game.assets),
  });

  if (game.store.db.hasSeenOpening || game.store.db.auto) {
    createCanvasBtn(veil, {
      id: "readOpening",
      label: "重看引子",
      x: 535 * s,
      y: 628 * s,
      w: 210 * s,
      h: 65 * s,
      onClick: () => game.openIntroduction(true),
      paint: (g, w, h, { hi }) => drawTextLine(g, "重看引子", 0, 0, w, h, 20 * s, hi ? "#ffffff" : COLORS.gold, "center", 2 * s, true),
    });
  }

  container.appendChild(veil);
}

/* =========================== IN-FILM HUD (Stage.swift + Film.swift + Scrubber.swift) =========================== */

export function computeChoiceLayout(boxW, boxH, labels) {
  const unit = boxW / 1280;
  const n = labels.length;
  const short = labels.every((l) => l.length <= 6);
  const gap = unit * (short ? 32 : 16);
  const strip = unit * 61;
  const budget = boxW * 0.94 - gap * (n - 1);
  const size = unit * (short ? 25.5 : 22.2);

  const probe = document.createElement("canvas").getContext("2d");
  probe.font = kaiFont(size);
  const measured = labels.map((l) => Math.ceil(probe.measureText(l).width));
  const sum = measured.reduce((a, b) => a + b, 0);
  const padding = Math.min(unit * (short ? 110 : 76), Math.max(unit * 44, (budget - sum) / n));
  const factor = Math.min(1, (budget - n * padding) / Math.max(1, sum));
  const fontSize = size * factor;
  const widths = measured.map((m) => m * factor + padding);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (n - 1);
  const left = (boxW - totalW) / 2;
  const center = boxH * 0.853;
  const h = Math.max(44, strip);
  const rects = [];
  let cx = left;
  for (let i = 0; i < n; i++) {
    rects.push({ x: cx, y: center - h / 2, w: widths[i], h });
    cx += widths[i] + gap;
  }
  return {
    rects,
    strip,
    fontSize,
    titleSize: boxW * 0.018,
    titleRect: { x: 0, y: center + strip / 2, w: boxW, h: boxH - (center + strip / 2) },
  };
}

export function renderStageHUD(game, hudLayer, box) {
  hudLayer.innerHTML = "";
  game.choiceButtons = [];
  game.seekBarEl = null;
  game.timerEl = null;
  game.sealBtnEl = null;

  const s = Math.min(1.7, Math.max(box.w < 640 ? 0.45 : 0.78, box.w / 1280));
  const compact = box.w < 640;
  const cs = compact ? Math.max(0.48, box.w / 1280) : Math.max(0.81, box.w / 1280);
  const topToolsH = compact ? Math.max(28, 56 * cs) : Math.max(44, 56 * cs);
  const titles = game.tabTitles;

  if (game.previewing) {
    const d = Math.max(44, 49 * s);
    createCanvasBtn(hudLayer, {
      id: "return",
      label: game.story.text("book.back", "返回原处"),
      x: box.w - 166 * s,
      y: 16 * s,
      w: 146 * s,
      h: d,
      onClick: () => game.back(),
      paint: (c, w, h, { hi }) => drawOutlineButton(c, w, h, game.story.text("book.back", "返回原处"), 17 * s, hi, false, "back", game.assets),
    });
    renderPlaybackStrip(game, hudLayer, box, true);
    return;
  }

  if (game.main.failed) {
    renderFailure(game, hudLayer, box);
    return;
  }

  // Choice buttons
  if (game.waiting && game.interactive) {
    const q = game.currentQuestion;
    const layout = computeChoiceLayout(box.w, box.h, q.labels);
    if (game.choiceID !== q.id) {
      game.choiceID = q.id;
      game.choiceSince = performance.now() / 1000;
    }
    const quiet = game.reduceMotion;
    q.labels.forEach((optLabel, i) => {
      const r = layout.rects[i];
      const unfoldAt = quiet ? 0 : game.choiceSince + 0.05 + i * 0.026;
      const btn = createCanvasBtn(hudLayer, {
        id: `choice${i}`,
        label: optLabel,
        x: r.x,
        y: r.y,
        w: r.w,
        h: r.h,
        active: i === game.selection,
        onClick: () => game.choose(i),
        paint: (c, w, h, st) => {
          const now = performance.now() / 1000;
          const open = quiet || st.down ? 1 : smoothstep((now - unfoldAt) / 0.32);
          const glow = st.hi ? 1 : 0;
          drawScrollChoice(c, game.assets, w, h, layout.strip, layout.fontSize, optLabel, open, glow, st.down ? 1 : 0);
        },
      });
      btn._choiceMeta = { label: optLabel, layout, unfoldAt };
      game.choiceButtons.push(btn);
    });
  }

  // Hotspot interactive object + jade seal
  const spot = game.pending;
  if (spot && game.main.ready && game.interactive) {
    if (game.touchID !== spot.key) {
      game.touchID = spot.key;
      game.touchBegan = performance.now() / 1000;
    }
    const ow = Math.max(44, (box.w * spot.w) / 100);
    const oh = Math.max(44, (box.h * spot.h) / 100);
    const ox = (box.w * spot.x) / 100 - ow / 2;
    const oy = (box.h * spot.y) / 100 - oh / 2;

    const sealW = Math.max(86, box.h * 0.186);
    const sealH = Math.max(44, box.h * 0.089);
    const sx = (box.w * spot.sealX) / 100 - sealW / 2;
    const sy = (box.h * spot.sealY) / 100 - sealH / 2;

    const sealBtn = createCanvasBtn(hudLayer, {
      id: "actionText",
      label: spot.label,
      tooltip: spot.label,
      x: sx,
      y: sy,
      w: sealW,
      h: sealH,
      onClick: () => game.take(),
      paint: (c, w, h, st) => {
        const elapsed = Math.max(0, performance.now() / 1000 - game.touchBegan);
        drawTouchSeal(c, w, h, spot.key === "cup", st.hi || game.hotspotHovered, elapsed, game.reduceMotion);
      },
    });
    game.sealBtnEl = sealBtn;

    createCanvasBtn(hudLayer, {
      id: "take",
      label: spot.label,
      tooltip: spot.label,
      x: ox,
      y: oy,
      w: ow,
      h: oh,
      onHover: (isH) => {
        game.hotspotHovered = isH;
        sealBtn._redraw();
      },
      onClick: () => game.take(),
      paint: () => {},
    });
  } else if (!spot) {
    game.touchID = "";
    game.hotspotHovered = false;
  }

  // Encyclopedia / Character discovery ribbon
  const note = game.flash;
  if (note && !spot && !game.waiting && game.interactive) {
    const caption = note.title;
    const compact = note.id === "card" && game.position.t < game.story.timing.cardHint / 24;
    const rh = Math.max(50, box.h * 0.104);
    const fs = Math.max(15, box.h * 0.026);
    const rw = compact ? rh : Math.max(box.w * 0.196, rh * 1.42 + fs * caption.split(" · ")[0].length * 1.09);
    const top = box.h * 0.023 + topToolsH + 4 * cs;
    createCanvasBtn(hudLayer, {
      id: "notice",
      label: caption,
      x: box.w - rw,
      y: top,
      w: rw,
      h: rh,
      onClick: () => game.show({ type: "detail", tab: note.type, entry: note }),
      paint: (c, w, h, { hi }) => drawRibbon(c, game.assets, w, h, caption, note.type, fs, hi),
    });
  }

  // Navigation HUD when awake or paused
  if (game.hud || (game.position.paused && !spot) || game.toolsOpen) {
    // Top-right Home & Settings
    const topY = box.h * 0.023;
    [
      { id: "settings", name: "设置", tip: "设置", act: () => game.openSettings() },
      {
        id: "home",
        name: "主页",
        tip: "返回主页",
        act: () => {
          if (game.playing) {
            game.main.pause();
            game.sample();
          }
          game.save();
          game.home();
        },
      },
    ].forEach((item, i) => {
      const x = box.w - 18 * cs - topToolsH - i * (topToolsH + 12 * cs);
      createCanvasBtn(hudLayer, {
        id: item.id,
        label: item.name,
        tooltip: item.tip,
        x,
        y: topY,
        w: topToolsH,
        h: topToolsH,
        onClick: item.act,
        paint: (c, w, h, { hi }) => drawCornerMedallion(c, game.assets, w, h, item.name, hi),
      });
    });

    const unread = game.unreadTabs;
    if (game.waiting) {
      const ids = game.atInn ? ["path", "save"] : ["path", "save", "toggle"];
      const size = Math.max(44, box.h * 0.079);
      const rx = box.w - Math.max(size * 0.64, box.w * 0.034);
      ids.forEach((id, i) => {
        const ry = box.h * 0.398 + i * Math.max(size + 3, box.h * 0.102);
        const sym = id === "toggle" ? (game.position.paused ? "play" : "pause") : id;
        const label = id === "toggle" ? (game.position.paused ? "继续" : "暂停") : titles[id];
        const dot = id === "path" && unread.size > 0;
        createCanvasBtn(hudLayer, {
          id,
          label,
          tooltip: label,
          x: rx - size / 2,
          y: ry - size / 2,
          w: size,
          h: size,
          onClick: () => (id === "toggle" ? game.toggle() : game.show({ type: "list", tab: id })),
          paint: (c, w, h, { hi, down }) => {
            const scale = sym === "save" ? 0.75 : sym === "play" || sym === "pause" ? 0.64 : 0.78;
            const d = Math.min(w, h) * scale * (down ? 0.92 : hi ? 1.095 : 1);
            drawVoyage(c, game.assets, sym, w / 2, h / 2, d, hi);
            if (dot) drawUnreadDot(c, w - 13, 4);
          },
        });
      });
      return;
    }

    // Right rail: path, book, people
    const diam = Math.max(44, box.h * 0.08);
    const step = Math.max(diam + 3, box.h * 0.102);
    const rx = box.w - Math.max(diam * 0.64, box.w * 0.034);
    const firstY = Math.max(box.h * 0.398, box.h * 0.292 + Math.max(50, box.h * 0.104) / 2 + diam / 2 + 1);
    ["path", "book", "people"].forEach((id, i) => {
      const hasDot = unread.has(id);
      createCanvasBtn(hudLayer, {
        id,
        label: titles[id],
        tooltip: titles[id],
        x: rx - diam / 2,
        y: firstY + i * step - diam / 2,
        w: diam,
        h: diam,
        onClick: () => game.show({ type: "list", tab: id }),
        paint: (c, w, h, { hi, down }) => {
          const scale = id === "book" ? 0.83 : 0.78;
          const d = Math.min(w, h) * scale * (down ? 0.92 : hi ? 1.095 : 1);
          drawVoyage(c, game.assets, id, w / 2, h / 2, d, hi);
          if (hasDot) drawUnreadDot(c, w - 13, 4);
        },
      });
    });

    if (spot) {
      const d = Math.max(44, 49 * s);
      createCanvasBtn(hudLayer, {
        id: "save",
        label: titles.save,
        tooltip: titles.save,
        x: box.w - 14 * s - d,
        y: topY + topToolsH + 6 * s,
        w: d,
        h: d,
        onClick: () => game.show({ type: "list", tab: "save" }),
        paint: (c, w, h, { hi, down }) => {
          const sz = Math.min(w, h) * 0.75 * (down ? 0.92 : hi ? 1.095 : 1);
          drawVoyage(c, game.assets, "save", w / 2, h / 2, sz, hi);
        },
      });
      return;
    }

    renderPlaybackStrip(game, hudLayer, box, false);
  }
}

function drawUnreadDot(ctx, x, y) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + 4.5, y + 4.5, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#fa6745";
  ctx.fill();
  ctx.strokeStyle = "#48291d";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function renderPlaybackStrip(game, hudLayer, box, isReplay) {
  const s = Math.min(1.7, Math.max(0.78, box.w / 1280));
  const d = Math.max(44, box.h * 0.067);
  const gap = Math.max(4, box.w * 0.006);
  const inset = box.w * 0.014;
  const bottom = box.h - d - Math.max(2, box.h * 0.004);
  const barH = Math.max(44, box.h * 0.064);
  const barY = bottom - barH;

  // Bottom dark gradient
  const panelH = d * 1.95;
  const bg = document.createElement("canvas");
  bg.className = "jhy-canvas-layer";
  bg.style.top = `${box.h - panelH}px`;
  bg.style.height = `${panelH}px`;
  hudLayer.appendChild(bg);
  const bgCtx = setupHiDPI(bg, box.w, panelH);
  blendRect(bgCtx, 0, 0, box.w, panelH, "rgba(2,9,7,0)", "rgba(2,9,7,0.88)");

  // Play / Pause button
  const paused = isReplay ? game.previewDone || game.previewPaused : game.position.paused;
  const sym = isReplay && game.previewDone ? "again" : paused ? "play" : "pause";
  const playLabel = isReplay && game.previewDone ? "再看一遍" : paused ? "继续" : "暂停";
  createCanvasBtn(hudLayer, {
    id: isReplay ? "reviewPlay" : "toggle",
    label: playLabel,
    tooltip: playLabel,
    x: inset,
    y: bottom,
    w: d,
    h: d,
    onClick: () => (isReplay ? game.toggleReview() : game.toggle()),
    paint: (c, w, h, { hi, down }) => {
      if (sym === "again") {
        drawSpringSymbol(c, game.assets, "again", w / 2, h / 2, Math.max(21, box.h * 0.036), hi ? "#ffffff" : COLORS.gold, hi);
      } else {
        const sz = Math.min(w, h) * 0.63 * (down ? 0.92 : hi ? 1.095 : 1);
        drawVoyage(c, game.assets, sym, w / 2, h / 2, sz, hi);
      }
    },
  });

  // Scene clock timer
  const timerCanvas = document.createElement("canvas");
  timerCanvas.style.cssText = `position:absolute;left:${inset + d + 9 * s}px;top:${bottom}px;width:${110 * s}px;height:${d}px;pointer-events:none;`;
  hudLayer.appendChild(timerCanvas);
  game.timerEl = { canvas: timerCanvas, w: 110 * s, h: d, s };
  paintTimer(game);

  // Fullscreen & Save buttons
  if (!isReplay) {
    ["full", "save"].forEach((key, i) => {
      const x = box.w - inset - d - i * (d + gap);
      const label = key === "full" ? "全屏" : game.tabTitles.save;
      createCanvasBtn(hudLayer, {
        id: key,
        label,
        tooltip: label,
        x,
        y: bottom,
        w: d,
        h: d,
        onClick: () => (key === "full" ? game.toggleFullscreen() : game.show({ type: "list", tab: "save" })),
        paint: (c, w, h, { hi, down }) => {
          const sc = key === "full" ? 0.61 : 0.75;
          const sz = Math.min(w, h) * sc * (down ? 0.92 : hi ? 1.095 : 1);
          drawVoyage(c, game.assets, key, w / 2, h / 2, sz, hi);
        },
      });
    });
  }

  // Divider + Speed buttons (1× 1.25× 1.5× 2×)
  const endX = box.w - inset - (isReplay ? 0 : 2 * (d + gap));
  const speedW = Math.max(200, 242 * s);
  const padRight = isReplay ? 0 : 14 * s;
  if (!isReplay) {
    const div = document.createElement("div");
    div.style.cssText = `position:absolute;left:${endX - 6 * s}px;top:${bottom + d / 2 - 9 * s}px;width:1px;height:${18 * s}px;background:rgba(243,212,151,0.44);pointer-events:none;`;
    hudLayer.appendChild(div);
  }
  const rateStart = endX - padRight - speedW;
  const rw = speedW / SPEED_RATES.length;
  const pt = Math.max(15, 18 * s);
  SPEED_RATES.forEach((spd, i) => {
    const chosen = game.store.options.speed === spd;
    const txt = `${spd}×`;
    createCanvasBtn(hudLayer, {
      id: `rate${i}`,
      label: `${spd} 倍速`,
      tooltip: spd === 1 ? "原速播放" : `${spd} 倍速播放`,
      x: rateStart + i * rw,
      y: bottom,
      w: rw,
      h: d,
      active: chosen,
      onClick: () => {
        game.wakeHUD();
        game.adjustOptions((o) => {
          o.speed = spd;
        });
      },
      paint: (c, w, h, { hi }) => {
        const shade = chosen ? COLORS.gold : hi ? "#ffffff" : "rgba(255,245,222,0.81)";
        if (chosen || hi) {
          const py = (h - pt * 1.68) / 2;
          const ph = pt * 1.68;
          const rad = pt * 0.56;
          c.beginPath();
          c.roundRect(2, py, w - 4, ph, rad);
          c.fillStyle = "rgba(16,20,17,0.6)";
          c.fill();
          c.strokeStyle = chosen ? COLORS.gold : "rgba(255,245,222,0.55)";
          c.lineWidth = Math.max(0.9, pt / 17);
          c.stroke();
        }
        drawTextLine(c, txt, 0, 0, w, h, pt, shade, "center", 0, true);
      },
    });
  });

  // Sailboat SeekBar
  const seekWrap = document.createElement("div");
  seekWrap.className = "seekbar-wrap";
  seekWrap.style.left = "0px";
  seekWrap.style.top = `${barY}px`;
  seekWrap.style.width = `${box.w}px`;
  seekWrap.style.height = `${barH}px`;
  const seekCanvas = document.createElement("canvas");
  seekWrap.appendChild(seekCanvas);
  hudLayer.appendChild(seekWrap);

  const seekState = { wrap: seekWrap, canvas: seekCanvas, w: box.w, h: barH, hover: false, dragging: false };
  game.seekBarEl = seekState;

  const pad = Math.max(52, box.w * 0.043);
  const usable = Math.max(1, box.w - 2 * pad);

  const seekToClientX = (clientX) => {
    const rect = seekWrap.getBoundingClientRect();
    const x = clientX - rect.left;
    const clock = game.clockScene;
    const scene = clock.current;
    const frac = Math.max(0, Math.min(1, (x - pad) / usable));
    const targetFrame = scene.seek(frac);
    game.seekToGlobalFrame(targetFrame);
  };

  seekWrap.addEventListener("pointerenter", () => {
    seekState.hover = true;
    game.holdingSeekBar = true;
    paintSeekBar(game);
  });
  seekWrap.addEventListener("pointerleave", () => {
    seekState.hover = false;
    if (!seekState.dragging) game.holdingSeekBar = false;
    paintSeekBar(game);
  });
  seekWrap.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    const rect = seekWrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const clock = game.clockScene;
    if (x < pad - 6 && clock.neighbor(-1)) {
      game.jumpScene(-1);
      return;
    }
    if (x > box.w - pad + 6 && clock.neighbor(1)) {
      game.jumpScene(1);
      return;
    }
    seekState.dragging = true;
    game.holdingSeekBar = true;
    seekWrap.setPointerCapture(e.pointerId);
    seekToClientX(e.clientX);
  });
  seekWrap.addEventListener("pointermove", (e) => {
    if (!seekState.dragging) return;
    e.stopPropagation();
    seekToClientX(e.clientX);
  });
  const endDrag = (e) => {
    if (!seekState.dragging) return;
    seekState.dragging = false;
    game.holdingSeekBar = seekState.hover;
    try {
      seekWrap.releasePointerCapture(e.pointerId);
    } catch (_) {}
    game.wakeHUD();
  };
  seekWrap.addEventListener("pointerup", endDrag);
  seekWrap.addEventListener("pointercancel", endDrag);

  paintSeekBar(game);
}

export function paintTimer(game) {
  if (!game.timerEl) return;
  const { canvas, w, h, s } = game.timerEl;
  const ctx = setupHiDPI(canvas, w, h);
  const scene = game.clockScene;
  drawTextLine(ctx, scene.current.label(scene.cursor), 0, 0, w, h, Math.max(13, 16 * s), COLORS.paper, "left", 0, true);
}

export function paintSeekBar(game) {
  if (!game.seekBarEl) return;
  const { canvas, w, h, hover, dragging } = game.seekBarEl;
  const topPad = 24;
  const totalH = h + 28;
  const ctx = setupHiDPI(canvas, w, totalH);
  const clock = game.clockScene;
  const scene = clock.current;
  const frame = clock.cursor;
  const frac = scene.progress(frame);
  const pad = Math.max(52, w * 0.043);
  const usable = Math.max(1, w - 2 * pad);
  const waterY = topPad + h * 0.56;
  const handleX = pad + usable * frac;
  const trackH = Math.max(2, h * 0.052);

  // Base track
  ctx.fillStyle = "rgba(255,245,222,0.28)";
  ctx.fillRect(pad, waterY - trackH / 2, usable, trackH);

  // Lit progress
  const lg = ctx.createLinearGradient(pad, 0, handleX, 0);
  lg.addColorStop(0, "#c89448");
  lg.addColorStop(1, "#ffe8aa");
  ctx.fillStyle = lg;
  ctx.fillRect(pad, waterY - trackH / 2, Math.max(0, handleX - pad), trackH);

  // Scene ticks
  for (const mk of scene.marks) {
    const mx = pad + usable * scene.progress(mk);
    drawSpark(ctx, mx, waterY, 3.6, COLORS.gold);
  }

  // Previous / Next scene chevrons
  const drawChevron = (cx, dir, enabled) => {
    if (!enabled) return;
    ctx.save();
    ctx.strokeStyle = hover ? COLORS.ivory : "rgba(243,212,151,0.75)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - dir * 4, waterY - 6);
    ctx.lineTo(cx + dir * 2.5, waterY);
    ctx.lineTo(cx - dir * 4, waterY + 6);
    ctx.stroke();
    ctx.restore();
  };
  drawChevron(pad * 0.45, -1, Boolean(clock.neighbor(-1)));
  drawChevron(w - pad * 0.45, 1, Boolean(clock.neighbor(1)));

  // Golden sailboat with wake ripples
  const shipSize = Math.max(28, Math.min(44, h * 0.85));
  const localSec = (frame - scene.first) / 24;
  drawSailing(ctx, game.assets, handleX, waterY, shipSize, localSec, hover || dragging, pad, usable, game.reduceMotion || dragging);
}

function renderFailure(game, hudLayer, box) {
  const s = Math.min(1.7, Math.max(0.78, box.w / 1280));
  const bg = document.createElement("canvas");
  bg.className = "jhy-canvas-layer";
  hudLayer.appendChild(bg);
  const ctx = setupHiDPI(bg, box.w, box.h);
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(0, 0, box.w, box.h);
  drawTextLine(ctx, game.story.text("error.movie", "影片暂时打不开，请检查网络或重试。"), 40, box.h / 2 - 74 * s, box.w - 80, 44 * s, 22 * s, COLORS.paper);

  const actions = [
    { label: game.story.text("film.retry", "重试"), fn: () => game.enter(game.position) },
    { label: game.story.text("film.load", "读档"), fn: () => game.show({ type: "list", tab: "save" }) },
    { label: game.story.text("film.home", "返回片头"), fn: () => game.home() },
  ];
  actions.forEach((act, i) => {
    createCanvasBtn(hudLayer, {
      id: `failure${i}`,
      label: act.label,
      x: box.w / 2 + (i * 150 - 218) * s,
      y: box.h / 2 + 14 * s,
      w: 136 * s,
      h: 50 * s,
      onClick: act.fn,
      paint: (c, w, h, { hi }) => drawOutlineButton(c, w, h, act.label, 18 * s, hi),
    });
  });
}

/* =========================== BRANCH MAP (BranchMap.swift) =========================== */

function sceneKeyForPoint(game, item, gateIdx) {
  if (gateIdx !== undefined && gateIdx !== null) {
    const code = { tip: "H7R1", inn: "G", card_reply: "N", q2: "Q" }[game.story.questions[gateIdx].id];
    return code ? `travel-${code}` : "travel-silk";
  }
  const act = game.story.actions.find((a) => a.label === item.title);
  if (act) return act.key === "cup" ? "travel-TOAST" : "travel-F";
  const map = {
    "path.city": "city",
    "path.gate": "travel-H8",
    "inn.court": "travel-COURT",
    "path.card": "travel-N2",
    "path.rail": "travel-R3",
    "path.zhou": "travel-PAIR",
    "path.cui": "travel-EAST",
    "path.rain": "travel-WET",
  };
  for (const [k, v] of Object.entries(map)) {
    const t = game.story.text(k, "");
    if (t && item.title === t) return item.art ? v : "travel-silk";
  }
  if (item.title === "齐贺接杯") return item.art ? "travel-COURT" : "travel-silk";
  return "travel-silk";
}

export function renderBranchMap(game, root, stageW, stageH) {
  const s = Math.min(stageW / 1280, stageH / 720);
  const points = game.story.history(game.position);
  const forks = game.story.routeForks(game.position);
  const changeVerb = game.story.text("path.change", "改选");
  const qIndices = [];
  const ids = new Map();
  points.forEach((pt, idx) => {
    if (pt.verb === changeVerb) {
      qIndices.push(idx);
      const fi = forks.findIndex((f) => f.title === pt.title);
      if (fi >= 0) ids.set(idx, fi);
    }
  });

  const safe = stageW * 0.035;
  const top = Math.max(57, 92 * s);
  const footer = Math.max(57, 93 * s);
  const title = game.story.text("title.episode", "第一章　·　洛城春宴");
  const unread = game.unreadTabs;
  const titles = game.tabTitles;

  // Sky background
  const sky = document.createElement("canvas");
  sky.className = "jhy-canvas-layer";
  root.appendChild(sky);
  const sctx = setupHiDPI(sky, stageW, stageH);
  drawJourneySky(sctx, game.assets, stageW, stageH, s);
  drawTextLine(sctx, title, safe + 55 * s, 0, stageW * 0.44, top, Math.max(19, 28 * s), COLORS.gold, "left", 2 * s, true);

  // Back arrow
  const d = Math.max(44, 54 * s);
  createCanvasBtn(root, {
    id: "close",
    label: "关闭并返回",
    x: safe - 8 * s,
    y: (top - d) / 2,
    w: d,
    h: d,
    onClick: () => game.back(),
    paint: (c, w, h, { hi }) => drawSpringSymbol(c, game.assets, "back", w / 2, h / 2, Math.max(20, 27 * s), hi ? "#ffe8aa" : COLORS.journeyMetal),
  });

  // Top-right 5 tabs
  const tw = Math.max(53, 79 * s);
  TABS.forEach((k, i) => {
    const hasDot = unread.has(k);
    createCanvasBtn(root, {
      id: `tab.${k}`,
      label: titles[k],
      x: stageW - safe - (TABS.length - i) * tw,
      y: top * 0.1,
      w: tw,
      h: top * 0.8,
      active: k === "path",
      onClick: () => game.show({ type: "list", tab: k }),
      paint: (c, w, h, { hi }) => {
        const tone = hi || k === "path" ? "#ffe8aa" : COLORS.journeyMetal;
        const icD = Math.max(22, 30 * s);
        const cx = w / 2, cy = h * 0.34;
        if (k === "star") {
          drawSpringSymbol(c, game.assets, "star", cx, cy, icD * 0.87, tone);
          drawVoyage(c, game.assets, "flower", cx, cy, 0.38 * icD, hi);
        } else {
          drawVoyage(c, game.assets, k, cx, cy, icD, hi || k === "path");
        }
        drawTextLine(c, titles[k], 0, h * 0.56, w, h * 0.38, Math.max(12.5, 15 * s), hi || k === "path" ? COLORS.ivory : tone);
        if (hasDot) drawLuoFlower(c, cx + icD / 2, cy - icD * 0.28, icD * 0.21, 0, true);
      },
    });
  });

  if (!points.length) return;

  // Scrollable map region
  const viewH = stageH - top - footer;
  const scrollEl = document.createElement("div");
  scrollEl.className = "jhy-hscroll";
  scrollEl.style.left = "0px";
  scrollEl.style.top = `${top}px`;
  scrollEl.style.width = `${stageW}px`;
  scrollEl.style.height = `${viewH}px`;
  root.appendChild(scrollEl);

  const unit = Math.min(viewH / 528, stageW / 1140);
  const pitch = stageW / Math.max(4, Math.round(stageW / (315 * unit)));
  const span = (points.length - 1) * pitch;
  const margin = Math.max((stageW - span) / 2, pitch * 0.5);
  const docW = Math.max(stageW, margin * 2 + span);

  const docEl = document.createElement("div");
  docEl.style.cssText = `position:relative;width:${docW}px;height:${viewH}px;`;
  scrollEl.appendChild(docEl);

  const lanePitch = Math.min(viewH * 0.208, 111 * unit);
  const nodes = [];
  let level = 0;
  const waveOffsets = [-0.56, 0.25, 0.94, 0.01, -0.8, -0.31, 0.74, 0.18];

  points.forEach((pt, i) => {
    const fork = ids.has(i) ? forks[ids.get(i)] : null;
    const prior = nodes.length ? nodes[nodes.length - 1].fork : null;
    const answer = Boolean(prior && prior.branchTitle === pt.title);
    const lane = answer ? prior.lane : null;
    const x = margin + i * pitch;
    let offset = 0;
    if (lane !== null && prior) {
      offset = (lane - (prior.choices - 1) * 0.5) * lanePitch;
    } else {
      offset = waveOffsets[level % 8] * lanePitch;
      level += 1;
    }
    const y = viewH * 0.459 + (points.length === 1 ? 0 : offset);
    const big = Boolean(fork) || points.length < 3;
    const nw = (points.length === 1 ? 356 : answer ? 202 : big ? 230 : 198) * unit;
    const nh = answer ? Math.max(47, 67 * unit) : nw * 0.7;
    const frame = { x: x - nw / 2, y: y - (answer ? 0.5 : 0.358) * nh, w: nw, h: nh };
    const ad = Math.max(44, 43 * unit);
    const action = { x: x - Math.max(38, 53 * unit), y: frame.y + frame.h, w: Math.max(76, 106 * unit), h: ad };
    nodes.push({ point: { x, y }, frame, action, fork, answer });
  });

  // Draw splines + unchosen branches + sailboat on document canvas
  const docCanvas = document.createElement("canvas");
  docCanvas.className = "jhy-canvas-layer";
  docEl.appendChild(docCanvas);
  const dctx = setupHiDPI(docCanvas, docW, viewH);

  // Unchosen dark branches
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i];
    const prev = nodes[i - 1];
    if (a.answer && prev.fork) {
      const start = { x: prev.frame.x + prev.frame.w - 9 * unit, y: prev.point.y };
      const end = i + 1 < nodes.length ? nodes[i + 1].point : { x: a.frame.x + a.frame.w + 40 * unit, y: a.point.y };
      for (let j = 0; j < prev.fork.choices; j++) {
        if (j === prev.fork.lane) continue;
        const vy = viewH * 0.459 + (j - (prev.fork.choices - 1) * 0.5) * lanePitch;
        const mid = { x: a.point.x, y: vy };
        drawJourneyRoute(dctx, start, mid, unit, false);
        drawJourneyBead(dctx, mid.x, mid.y, 15 * unit, false);
        if (i + 1 < nodes.length) drawJourneyRoute(dctx, mid, end, unit, false);
      }
    }
  }

  // Chosen lit gold spline path
  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1];
    const b = nodes[i];
    const start = { x: a.frame.x + a.frame.w - 15 * unit, y: a.point.y };
    const end = { x: b.frame.x + 15 * unit, y: b.point.y };
    drawJourneyRoute(dctx, start, end, unit, true);
    drawJourneyBead(dctx, (start.x + end.x) / 2, (start.y + end.y) / 2, 11 * unit, true);
  }

  // Golden sailboat over current node
  const lastNode = nodes[nodes.length - 1];
  const shipPos = { x: lastNode.point.x, y: lastNode.frame.y - 26 * unit };
  drawGlow(dctx, shipPos.x, shipPos.y, 59 * unit, "rgba(255,208,127,0.44)");
  drawVoyage(dctx, game.assets, "ship", shipPos.x, shipPos.y, 45 * unit, true);

  // Interactive node cards + undo/rechoose buttons
  points.forEach((item, i) => {
    const node = nodes[i];
    const caption = item.title || game.story.text("path.toast", "齐贺接杯");
    const thumbKey = sceneKeyForPoint(game, item, ids.get(i));
    const isCurrent = i === points.length - 1;
    const isAnswer = node.answer;
    const enabled = item.end >= item.start;

    createCanvasBtn(docEl, {
      id: `replay${i}`,
      label: `${enabled ? "从这里播放 " : ""}${caption}${isCurrent ? "，当前" : ""}`,
      x: node.frame.x,
      y: node.frame.y,
      w: node.frame.w,
      h: node.frame.h,
      active: isCurrent,
      disabled: !enabled,
      onClick: () => game.replayStory(item, false),
      paint: (c, w, h, { hi }) => {
        const col = hi ? "#ffe8aa" : COLORS.journeyMetal;
        if (isAnswer) {
          pathJourneyWindow(c, 2 * unit, 4 * unit, w - 4 * unit, h - 8 * unit, 10 * unit);
          c.fillStyle = hi ? "#713119" : "rgba(18,53,45,0.96)";
          c.fill();
          c.strokeStyle = col;
          c.lineWidth = hi ? 1.6 : 0.85;
          c.stroke();
          const f = Math.max(13, 16 * unit);
          if ((caption.length + 2) * f <= w) {
            drawTextLine(c, caption, 0, 0, w, h, f, COLORS.ivory);
          } else {
            const chars = [...caption];
            let n = Math.ceil(chars.length / 2);
            if (n < chars.length && "，。！？".includes(chars[n])) n += 1;
            const fs = Math.min(f, (w - 12) / Math.max(n, chars.length - n));
            const l1 = chars.slice(0, n).join("");
            const l2 = chars.slice(n).join("");
            drawTextLine(c, l1, 0, -fs * 0.66, w, h, fs, COLORS.ivory);
            drawTextLine(c, l2, 0, fs * 0.66, w, h, fs, COLORS.ivory);
          }
        } else {
          const ph = h * 0.72;
          const img = game.assets.getPlate(thumbKey);
          drawJourneyFrame(c, game.assets, 5 * unit, 3 * unit, w - 10 * unit, ph - 4 * unit, unit, hi, img);
          if (enabled) {
            const px = w - 5 * unit - ph * 0.21;
            const py = ph - 1 * unit - ph * 0.207;
            drawOval(c, px, py, ph * 0.274, ph * 0.274, "rgba(29,20,11,0.85)");
            drawOval(c, px, py, ph * 0.274, ph * 0.274, col, Math.max(0.8, unit));
            drawVoyage(c, game.assets, "play", px, py, ph * 0.146, hi);
          }
          const tx = 9 * unit, ty = ph - 3 * unit, tw2 = w - 18 * unit, th2 = h - ph + 1 * unit;
          pathJourneyWindow(c, tx, ty, tw2, th2, 13 * unit);
          const lg = c.createLinearGradient(tx, ty, tx, ty + th2);
          lg.addColorStop(0, hi ? "#984220" : "#62341e");
          lg.addColorStop(1, hi ? "#632116" : "#351d10");
          c.fillStyle = lg;
          c.fill();
          c.strokeStyle = col;
          c.lineWidth = Math.max(0.8, 1.15 * unit);
          c.stroke();
          drawSpark(c, tx + 10 * unit, ty + th2 / 2, 2.9 * unit, COLORS.journeyMetal);
          drawSpark(c, tx + tw2 - 10 * unit, ty + th2 / 2, 2.9 * unit, COLORS.journeyMetal);
          const f = Math.min(Math.max(14, 19 * unit), (tw2 - 18 * unit) / (caption.length + 1));
          drawTextLine(c, caption, tx, ty, tw2, th2, f, hi ? COLORS.ivory : col, "center", f * 0.045);
        }
      },
    });

    createCanvasBtn(docEl, {
      id: `rewind${i}`,
      label: `${item.verb} ${caption}`,
      x: node.action.x,
      y: node.action.y,
      w: node.action.w,
      h: node.action.h,
      onClick: () => {
        if (ids.has(i)) {
          game.replayStory(item, true);
        } else {
          game.show({ type: "confirm", action: { kind: "rewind", point: item } });
        }
      },
      paint: (c, w, h, { hi }) => {
        const col = hi ? "#ffe8aa" : COLORS.journeyMetal;
        const redoText = game.story.text("path.redo", "重走");
        if (item.verb === redoText && !hi) {
          drawOval(c, w / 2, h / 2, 24 * unit, 24 * unit, "rgba(11,35,27,0.47)");
          drawSpringSymbol(c, game.assets, "again", w / 2, h / 2, Math.max(12.8, 15.6 * unit), "rgba(237,200,135,0.84)");
          return;
        }
        const f = Math.max(13, 15.5 * unit);
        const bw = f * (item.verb.length + 2);
        const vx = (w - bw) / 2;
        if (hi) drawGlow(c, w / 2, h / 2, bw * 0.6, "rgba(255,205,130,0.29)");
        drawSpringSymbol(c, game.assets, "again", vx + f * 0.6, h / 2, f * 1.12, col);
        drawTextLine(c, item.verb, vx + f * 0.62, 0, bw, h, f, hi ? COLORS.ivory : col);
      },
    });
  });

  // Mouse drag + wheel horizontal pan
  let dragging = false, dragX = 0, initScroll = 0;
  scrollEl.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    dragX = e.clientX;
    initScroll = scrollEl.scrollLeft;
    scrollEl.classList.add("dragging");
  });
  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    scrollEl.scrollLeft = initScroll + (dragX - e.clientX);
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
    scrollEl.classList.remove("dragging");
  });
  scrollEl.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      scrollEl.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  // Footer navigation bar
  const entries = [0, ...qIndices.filter((idx) => idx !== 0)];
  const footY = stageH - footer;
  const navW = Math.min(stageW * 0.64, entries.length * 166 * s);
  const navX = safe + d + 4 * s;
  const step = navW / entries.length;
  const limit = Math.max(0, docW - stageW);

  const panTo = (idx) => {
    const target = Math.max(0, Math.min(limit, nodes[idx].point.x - pitch * 1.5));
    scrollEl.scrollTo({ left: target, behavior: "smooth" });
  };

  if (limit > 1) {
    if (entries.length > 1) {
      const railC = document.createElement("canvas");
      railC.style.cssText = `position:absolute;left:${navX}px;top:${footY}px;width:${navW}px;height:${footer}px;pointer-events:none;`;
      root.appendChild(railC);
      const rctx = setupHiDPI(railC, navW, footer);
      rctx.strokeStyle = "rgba(237,200,135,0.7)";
      rctx.lineWidth = s;
      rctx.beginPath();
      rctx.moveTo(step / 2, footer * 0.245);
      rctx.lineTo(navW - step / 2, footer * 0.245);
      rctx.stroke();
    }

    const jumpBtns = [];
    entries.forEach((idx, j) => {
      const name = idx === 0 ? "卷首" : points[idx].title;
      const meta = { active: j === entries.length - 1 };
      const jb = createCanvasBtn(root, {
        id: `jump${idx}`,
        label: `定位 ${name}`,
        x: navX + j * step,
        y: footY,
        w: step,
        h: footer,
        active: meta.active,
        onClick: () => panTo(idx),
        paint: (c, w, h, { hi }) => {
          const act = meta.active;
          const f = Math.max(12.5, 16 * s);
          drawJourneyBead(c, w / 2, h * 0.245, f * (act ? 1.18 : 0.8), true);
          drawTextLine(c, name, 0, h * 0.36, w, h * 0.56, Math.min(f, (w - 4) / name.length), hi ? "#ffffff" : COLORS.journeyMetal);
        },
      });
      jb._meta = meta;
      jumpBtns.push(jb);
    });

    createCanvasBtn(root, {
      id: "earlier",
      label: "向前翻",
      x: safe,
      y: footY,
      w: d,
      h: footer,
      onClick: () => scrollEl.scrollBy({ left: -pitch * 2, behavior: "smooth" }),
      paint: (c, w, h, { hi }) => drawSpringSymbol(c, game.assets, "back", w / 2, h / 2, Math.max(20, 27 * s), hi ? "#ffe8aa" : COLORS.journeyMetal),
    });

    createCanvasBtn(root, {
      id: "later",
      label: "向后翻",
      x: navX + navW + 3 * s,
      y: footY,
      w: d,
      h: footer,
      onClick: () => scrollEl.scrollBy({ left: pitch * 2, behavior: "smooth" }),
      paint: (c, w, h, { hi }) => {
        c.save();
        c.translate(w, 0);
        c.scale(-1, 1);
        drawSpringSymbol(c, game.assets, "back", w / 2, h / 2, Math.max(20, 27 * s), hi ? "#ffe8aa" : COLORS.journeyMetal);
        c.restore();
      },
    });

    createCanvasBtn(root, {
      id: "locate",
      label: "回到当前",
      x: stageW - safe - 169 * s,
      y: footY,
      w: 169 * s,
      h: footer,
      onClick: () => panTo(points.length - 1),
      paint: (c, w, h, { hi }) => {
        drawVoyage(c, game.assets, "ship", w * 0.21, h / 2, Math.max(27, 37 * s), hi);
        drawTextLine(c, "回到当前", w * 0.28, 0, w * 0.72, h, Math.max(14, 18 * s), hi ? "#ffffff" : COLORS.journeyMetal);
      },
    });

    scrollEl.addEventListener("scroll", () => {
      const midX = scrollEl.scrollLeft + stageW / 2;
      let best = 0, bestDist = Infinity;
      entries.forEach((idx, j) => {
        const dist = Math.abs(nodes[idx].point.x - midX);
        if (dist < bestDist) {
          bestDist = dist;
          best = j;
        }
      });
      jumpBtns.forEach((jb, j) => {
        if (jb._meta.active !== (j === best)) {
          jb._meta.active = j === best;
          jb._redraw();
        }
      });
    });

    // Jump immediately to current node
    scrollEl.scrollLeft = Math.max(0, Math.min(limit, lastNode.point.x - pitch * 1.5));
  }
}

/* =========================== LIBRARY / DETAIL / SAVE / CONFIRM =========================== */

function makeSpread(w, h) {
  const s = Math.min(w / 1280, h / 720);
  const pw = Math.min(w, 1510 * s);
  const ph = Math.min(h, 816 * s);
  const page = { x: (w - pw) / 2, y: (h - ph) / 2, w: pw, h: ph };
  const box = (rx, ry, rw, rh) => ({
    x: page.x + rx * pw,
    y: page.y + ry * ph,
    w: rw * pw,
    h: rh * ph,
  });
  return {
    w,
    h,
    s,
    page,
    box,
    leaf: box(0.12, 0.173, 0.79, 0.698),
    content: box(0.481, 0.242, 0.371, 0.544),
    library: box(0.481, 0.224, 0.378, 0.55),
    display(isPerson) {
      if (isPerson) {
        const dh = Math.min(ph * 0.828, pw * 0.474);
        const dw = (dh * 1664) / 2304;
        return { x: page.x + pw * 0.326 - 0.534 * dw, y: page.y + ph / 2 - dh * 0.463, w: dw, h: dh };
      }
      return box(0.119, 0.251, 0.319, 0.488);
    },
  };
}

function renderLuoShell(game, root, tab, spread, empty = false, showBack = false) {
  const s = spread.s;
  const bg = document.createElement("canvas");
  bg.className = "jhy-canvas-layer";
  root.appendChild(bg);
  const ctx = setupHiDPI(bg, spread.w, spread.h);
  drawLuoBackdrop(ctx, game.assets, spread.w, spread.h, spread, empty ? "empty" : tab);

  const unread = game.unreadTabs;
  const titles = game.tabTitles;
  const f = Math.max(13.5, 17 * s);
  const d = Math.max(44, 56 * s);
  const rowH = Math.min(87 * s, spread.page.h * 0.126);
  const list = game.main.failed ? ["save"] : TABS;

  if (showBack) {
    const br = spread.box(0.397, 0.07, 0.155, 0.092);
    createCanvasBtn(root, {
      id: "index",
      label: "返回目录",
      x: br.x,
      y: br.y,
      w: br.w,
      h: br.h,
      onClick: () => game.show({ type: "list", tab }),
      paint: (c, w, h, { hi }) => {
        const tone = hi ? "#ffe0a5" : "#efd2a0";
        const fs = Math.max(15, 20 * s);
        drawSpringSymbol(c, game.assets, "back", fs, h / 2, fs * 1.15, tone);
        drawTextLine(c, "返回目录", fs * 2, 0, w - fs * 2, h, fs, tone, "left");
      },
    });
  }

  list.forEach((k, i) => {
    const y = spread.page.y + spread.page.h / 2 + (i - list.length / 2) * rowH;
    const hasDot = unread.has(k);
    createCanvasBtn(root, {
      id: `tab.${k}`,
      label: titles[k],
      x: spread.page.x + spread.page.w * 0.022,
      y,
      w: Math.max(62, 85 * s),
      h: rowH,
      active: k === tab,
      onClick: () => game.show({ type: "list", tab: k }),
      paint: (c, w, h, { hi }) => {
        const active = k === tab;
        const tone = hi || active ? "#ffe0a5" : "#efd2a0";
        const cx = w * 0.5, cy = h * 0.326;
        if (hi) drawGlow(c, cx, cy, h * 0.58, "rgba(237,190,101,0.25)");
        const icD = Math.min(f * 2.24, h * 0.5);
        if (k === "star") {
          drawSpringSymbol(c, game.assets, "star", cx, cy, icD * 0.85, tone);
          drawVoyage(c, game.assets, "flower", cx, cy - 0.06 * icD, icD * 0.345, hi);
        } else {
          drawVoyage(c, game.assets, k, cx, cy, icD, hi || active);
        }
        drawTextLine(c, titles[k], 0, h * 0.58, w, h * 0.34, f, hi || active ? "#ffffff" : tone, "center", f * 0.061);
        if (active) drawFilament(c, w * 0.1, w * 0.9, h * 0.965, COLORS.gold);
        if (hasDot) drawLuoFlower(c, cx + icD * 0.46, cy - icD * 0.39, f * 0.38, 0, true);
      },
    });
  });

  // Ornate 5-petal close button
  const cxRatio = empty ? 0.93 : 0.868;
  const cyRatio = empty ? 0.093 : 0.21;
  createCanvasBtn(root, {
    id: "close",
    label: "关闭并返回",
    x: spread.page.x + spread.page.w * cxRatio - d / 2,
    y: spread.page.y + spread.page.h * cyRatio - d / 2,
    w: d,
    h: d,
    onClick: () => game.back(),
    paint: (c, w, h, { hi }) => {
      const tone = hi ? "#ffe0a5" : "#efd2a0";
      const rad = Math.min(w, h) * 0.364;
      c.save();
      c.translate(w / 2, h / 2);
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - 0.31;
        const at = (ang, sc) => [Math.cos(ang) * rad * sc, Math.sin(ang) * rad * sc];
        const [sx, sy] = at(a, 0.76);
        const [c1x, c1y] = at(a + 0.25, 1.25);
        const [c2x, c2y] = at(a + 1.0, 1.25);
        const [ex, ey] = at(a + (Math.PI * 2) / 5, 0.76);
        if (i === 0) c.moveTo(sx, sy);
        c.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
      }
      c.closePath();
      c.fillStyle = hi ? "#974326" : "#532416";
      c.fill();
      c.strokeStyle = tone;
      c.lineWidth = 1.15;
      c.stroke();
      drawSpringSymbol(c, game.assets, "close", 0, 0, rad * 1.1, tone);
      c.restore();
    },
  });
}

export function renderLibrary(game, root, tab, stageW, stageH) {
  if (tab === "save") {
    renderSaveSlots(game, root, stageW, stageH);
    return;
  }
  const list = game.story.rows(game.position, tab, game.store.db.pins);
  if (list.length === 1) {
    game.show({ type: "detail", tab, entry: list[0] });
    return;
  }
  const spread = makeSpread(stageW, stageH);
  const s = spread.s;
  renderLuoShell(game, root, tab, spread, list.length === 0, false);

  const area = { x: spread.library.x + 6 * s, y: spread.library.y, w: spread.library.w - 12 * s, h: spread.library.h };
  if (list.length === 0) {
    const emptyCanvas = document.createElement("canvas");
    emptyCanvas.className = "jhy-canvas-layer";
    root.appendChild(emptyCanvas);
    const ctx = setupHiDPI(emptyCanvas, stageW, stageH);
    const copy = tab === "people" ? "暂未收录具名人物。" : tab === "star" ? "此处还没有收藏。" : "此刻尚无记录。";
    drawTextLine(ctx, game.tabTitles[tab], area.x, area.y + area.h * 0.25, area.w, 86 * s, 50 * s, COLORS.gold, "left", 6 * s);
    drawTextLine(ctx, copy, area.x, area.y + area.h * 0.48, area.w, 52 * s, Math.max(17, 24 * s), COLORS.paper, "left");
    return;
  }

  // Hero artwork canvas (live updates on row hover)
  const heroCanvas = document.createElement("canvas");
  heroCanvas.className = "jhy-canvas-layer";
  root.appendChild(heroCanvas);
  const paintHero = (entry) => {
    const ctx = setupHiDPI(heroCanvas, stageW, stageH);
    const zone = spread.display(entry.type === "people");
    drawAlbumMount(ctx, game.assets, game.story.plateKey(entry), zone, s);
  };
  const firstEntry = list.find((e) => !game.position.read.includes(entryKey(e))) || list[0];
  paintHero(firstEntry);

  // Directory header
  const headingH = Math.max(39, 57 * s);
  const unreadCnt = list.filter((e) => !game.position.read.includes(entryKey(e))).length;
  const countStr = unreadCnt > 0 ? `共 ${list.length} 条　　未读 ${unreadCnt}` : `共 ${list.length} 条　　已读`;
  const headCanvas = document.createElement("canvas");
  headCanvas.style.cssText = `position:absolute;left:${area.x}px;top:${area.y}px;width:${area.w}px;height:${headingH}px;pointer-events:none;`;
  root.appendChild(headCanvas);
  const hctx = setupHiDPI(headCanvas, area.w, headingH);
  drawTextLine(hctx, game.story.text("title.episode", "第一章　·　洛城春宴"), 0, 0, area.w, headingH, 23 * s, COLORS.gold, "left", s);
  drawTextLine(hctx, countStr, 0, 0, area.w - 2 * s, headingH, Math.max(12, 16.5 * s), COLORS.luoPale, "right");
  hctx.fillStyle = COLORS.luoBrass;
  hctx.fillRect(0, headingH - 1, area.w, 1);

  // Scrollable entries list
  const listEl = document.createElement("div");
  listEl.className = "jhy-scroll";
  listEl.style.left = `${area.x}px`;
  listEl.style.top = `${area.y + headingH}px`;
  listEl.style.width = `${area.w + 10}px`;
  listEl.style.height = `${area.h - headingH}px`;
  root.appendChild(listEl);

  const visibleCount = Math.min(list.length, Math.max(1, Math.floor((area.h - headingH) / 44)));
  const step = Math.min(102 * s, (area.h - headingH) / visibleCount);
  const inner = document.createElement("div");
  inner.style.cssText = `position:relative;width:${area.w - 4}px;height:${list.length * step}px;`;
  listEl.appendChild(inner);

  list.forEach((item, i) => {
    const key = game.story.plateKey(item);
    const fresh = !game.position.read.includes(entryKey(item));
    const fs = Math.max(15, Math.min(step * 0.37, 24 * s));
    createCanvasBtn(inner, {
      id: `entry.${item.id}`,
      label: `${item.title}，${item.tag}`,
      x: 0,
      y: i * step,
      w: area.w - 4,
      h: step,
      onHover: (isH) => {
        if (isH) paintHero(item);
      },
      onClick: () => game.show({ type: "detail", tab, entry: item }),
      paint: (c, w, h, { hi }) => {
        if (hi) blendRect(c, 0, 0, w, h, "rgba(200,134,72,0.28)", "rgba(223,181,131,0.01)", true);
        const tw = h * 1.24, th = h * 0.82;
        const img = game.assets.getPlate(key, true);
        if (img) drawPicture(c, img, 5, h * 0.09, tw, th, false);
        const tx = 5 + tw + fs * 0.7;
        const end = w - fs * 1.74;
        const tagF = Math.max(12, fs * 0.68);
        c.font = kaiFont(tagF);
        const tagW = c.measureText(item.tag).width;
        const inline = end - tx - tagW - fs > item.title.length * fs;
        const room = end - tx - (inline ? tagW + fs * 0.42 : 0);
        drawTextLine(c, item.title, tx, 0, room, h, Math.min(fs, room / (item.title.length + 1)), hi ? "#ffffff" : COLORS.luoBody, "left");
        if (inline) drawTextLine(c, item.tag, end - tagW, 0, tagW, h, tagF, COLORS.luoPale, "left");
        if (fresh) {
          drawLuoFlower(c, w - fs * 0.75, h / 2, fs * 0.43, 0, true);
        } else if (hi) {
          const ax = w - fs * 0.75;
          c.strokeStyle = "#ffe0a5";
          c.lineWidth = 1.3;
          c.beginPath();
          c.moveTo(ax - fs * 0.12, h / 2 - fs * 0.19);
          c.lineTo(ax + fs * 0.1, h / 2);
          c.lineTo(ax - fs * 0.12, h / 2 + fs * 0.19);
          c.stroke();
        }
        drawFilament(c, 0, w, h - 1, COLORS.rule);
      },
    });
  });
}

export function renderDetail(game, root, tab, entry, stageW, stageH) {
  const list = game.story.rows(game.position, tab, game.store.db.pins);
  const spread = makeSpread(stageW, stageH);
  const s = spread.s;
  renderLuoShell(game, root, tab, spread, false, list.length > 1);

  const heroCanvas = document.createElement("canvas");
  heroCanvas.className = "jhy-canvas-layer";
  root.appendChild(heroCanvas);
  const hctx = setupHiDPI(heroCanvas, stageW, stageH);
  drawAlbumMount(hctx, game.assets, game.story.plateKey(entry), spread.display(entry.type === "people"), s);

  const isShort = entry.body.length < 68;
  const cRect = {
    x: spread.content.x,
    y: spread.content.y + (isShort ? spread.page.h * 0.09 : 0),
    w: spread.content.w,
    h: spread.content.h - (isShort ? spread.page.h * 0.09 : 0),
  };
  const head = Math.max(46, 73 * s);
  const pinH = Math.max(44, 52 * s);
  const marked = game.store.db.pins.includes(entry.id);

  // Heading canvas
  const hd = document.createElement("canvas");
  hd.style.cssText = `position:absolute;left:${cRect.x}px;top:${cRect.y}px;width:${cRect.w}px;height:${head}px;pointer-events:none;`;
  root.appendChild(hd);
  const ctx = setupHiDPI(hd, cRect.w, head);
  const fs = Math.min((entry.type === "people" ? 46 : 38) * s, (cRect.w - pinH) / (entry.title.length + 1));
  drawTextLine(ctx, entry.title, 0, 0, cRect.w - pinH, head, fs, COLORS.gold, "left", fs * 0.08);
  const tagSize = Math.max(13, 17.5 * s);
  const tagX = entry.title.length * fs * 1.08 + fs * 0.45;
  ctx.font = kaiFont(tagSize);
  const tagW = ctx.measureText(entry.tag).width;
  if (tagW + tagX < cRect.w - pinH) {
    drawTextLine(ctx, entry.tag, tagX, 0.08 * head, tagW + 8, head, tagSize, COLORS.luoPale, "left");
  }
  blendRect(ctx, 0, head - 1, cRect.w, 1, "rgba(217,166,98,0.8)", "rgba(207,171,102,0.1)", true);

  // Bookmark star toggle
  createCanvasBtn(root, {
    id: "mark",
    label: marked ? "取消收藏" : "收藏",
    tooltip: marked ? "取消收藏" : "收藏",
    x: cRect.x + cRect.w - pinH,
    y: cRect.y + (head - pinH) / 2,
    w: pinH,
    h: pinH,
    active: marked,
    onClick: () => game.togglePin(entry, tab),
    paint: (g, w, h, { hi }) => {
      const f = Math.max(16, 21 * s);
      if (hi) drawGlow(g, w / 2, h / 2, f, "rgba(255,186,88,0.23)");
      drawSpringSymbol(g, game.assets, marked ? "bookmark.fill" : "star", w / 2, h / 2, f * 1.35, marked ? COLORS.gold : hi ? "#ffe0a5" : "#efd2a0");
    },
  });

  // Scrollable readable paragraph
  const gap = 18 * s;
  const bodyWrap = document.createElement("div");
  bodyWrap.className = "jhy-scroll";
  bodyWrap.style.left = `${cRect.x}px`;
  bodyWrap.style.top = `${cRect.y + head + gap}px`;
  bodyWrap.style.width = `${cRect.w + 10}px`;
  bodyWrap.style.height = `${Math.max(80, cRect.h - head - gap)}px`;
  const p = document.createElement("p");
  p.className = "detail-body-text";
  const bodyFs = Math.max(entry.id === "secret" ? 18 : 16, Math.min(cRect.w / (isShort ? 18.9 : 17.9), 24 * s));
  p.style.fontSize = `${bodyFs}px`;
  p.textContent = entry.body;
  bodyWrap.appendChild(p);
  root.appendChild(bodyWrap);
}

export function renderSaveSlots(game, root, stageW, stageH) {
  const spread = makeSpread(stageW, stageH);
  const s = spread.s;
  renderLuoShell(game, root, "save", spread, false, false);

  const rect = spread.box(0.316, 0.246, 0.534, 0.528);
  const lineH = rect.h / 4;
  const bg = document.createElement("canvas");
  bg.style.cssText = `position:absolute;left:${rect.x}px;top:${rect.y}px;width:${rect.w}px;height:${rect.h}px;pointer-events:none;`;
  root.appendChild(bg);
  const ctx = setupHiDPI(bg, rect.w, rect.h);

  drawTextLine(ctx, game.tabTitles.save, 0, 0, rect.w, lineH * 0.58, Math.max(18, 29 * s), COLORS.gold, "left", 3 * s);
  drawTextLine(ctx, "自动记住上次停下处；三格手动存档保存在浏览器本地，读档会沿用当时的选择与未读记录。", 0, rect.h - lineH * 0.39, rect.w, lineH * 0.39, Math.max(12, 15 * s), COLORS.luoPale, "left");

  const labels = ["壹", "贰", "叁"];
  for (let i = 0; i < 3; i++) {
    const slot = game.store.db.slots[i];
    const ry = (0.58 + i) * lineH;
    const dateStr = slot ? formatSlotDate(slot.date) : game.story.text("save.empty", "空位");
    blendRect(ctx, 0, ry, rect.w, 1, COLORS.rule, "rgba(237,209,172,0.09)", true);
    drawTextLine(ctx, `存档　${labels[i]}`, 0, ry, rect.w * 0.25, lineH, Math.max(15, 21 * s), COLORS.luoBody, "left");
    drawTextLine(ctx, dateStr, rect.w * 0.24, ry, rect.w * 0.39, lineH, Math.max(12.5, 16 * s), COLORS.luoPale, "left");

    const bh = Math.max(44, 48 * s);
    const by = rect.y + ry + (lineH - bh) / 2;
    if (!game.title && !game.main.failed) {
      const wLabel = slot ? "覆盖" : "存入";
      createCanvasBtn(root, {
        id: `write${i}`,
        label: `${wLabel}存档${labels[i]}`,
        x: rect.x + rect.w - rect.w * 0.37,
        y: by,
        w: rect.w * 0.166,
        h: bh,
        onClick: () => (slot ? game.show({ type: "confirm", action: { kind: "write", slot: i } }) : game.executeConfirm({ kind: "write", slot: i })),
        paint: (c, w, h, { hi }) => drawOutlineButton(c, w, h, wLabel, Math.max(14, 17 * s), hi),
      });
    }
    if (slot) {
      createCanvasBtn(root, {
        id: `read${i}`,
        label: `读取存档${labels[i]}`,
        x: rect.x + rect.w - rect.w * 0.18,
        y: by,
        w: rect.w * 0.166,
        h: bh,
        onClick: () => game.show({ type: "confirm", action: { kind: "load", slot: i } }),
        paint: (c, w, h, { hi }) => drawOutlineButton(c, w, h, "读取", Math.max(14, 17 * s), hi, true),
      });
    }
  }
}

export function renderConfirm(game, root, action, stageW, stageH) {
  const s = Math.min(1.5, Math.max(0.78, stageW / 1280));
  const shade = document.createElement("div");
  shade.style.cssText = "position:absolute;inset:0;background:rgba(3,9,9,0.72);";
  const cancelFn = () => {
    if (action.kind === "restart") game.back();
    else if (action.kind === "rewind") game.show({ type: "list", tab: "path" });
    else game.show({ type: "list", tab: "save" });
  };
  shade.addEventListener("click", cancelFn);
  root.appendChild(shade);

  const pw = Math.min(stageW * 0.9, 610 * s);
  const ph = 286 * s;
  const px = (stageW - pw) / 2;
  const py = (stageH - ph) / 2;

  const panel = document.createElement("div");
  panel.style.cssText = `position:absolute;left:${px}px;top:${py}px;width:${pw}px;height:${ph}px;`;
  panel.addEventListener("click", (e) => e.stopPropagation());
  root.appendChild(panel);

  let title = "", desc = "";
  if (action.kind === "restart") {
    title = game.story.text("confirm.again", "重赴春宴？");
    desc = game.story.text("confirm.againText", "会替换自动进度，保留手动存档和收藏。");
  } else if (action.kind === "write") {
    title = `覆盖第 ${action.slot + 1} 格？`;
    desc = game.story.text("confirm.writeText", "原来的手动存档将被替换。");
  } else if (action.kind === "load") {
    title = `读取第 ${action.slot + 1} 格？`;
    desc = game.story.text("confirm.readText", "替换本次进度，保留收藏。");
  } else if (action.kind === "rewind") {
    title = `回到「${action.point.title}」？`;
    desc = game.story.text("confirm.rewindText", "清去这之后的选择与记录，手动存档和收藏保留。");
  }

  const c = document.createElement("canvas");
  c.className = "jhy-canvas-layer";
  panel.appendChild(c);
  const ctx = setupHiDPI(c, pw, ph);
  blendRect(ctx, 0, 0, pw, ph, "rgba(17,36,35,0.99)", "rgba(12,26,26,0.99)", true);
  ctx.strokeStyle = "rgba(205,173,117,0.73)";
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, pw - 1, ph - 1);
  ctx.strokeStyle = COLORS.rule;
  ctx.strokeRect(5.5, 5.5, pw - 11, ph - 11);
  drawTextLine(ctx, title, 16, 48 * s, pw - 32, 56 * s, 26 * s, COLORS.paper);
  drawTextLine(ctx, desc, 24, 104 * s, pw - 48, 40 * s, 17 * s, COLORS.soft);

  createCanvasBtn(panel, {
    id: "cancel",
    label: "取消",
    x: pw * 0.23,
    y: 182 * s,
    w: 142 * s,
    h: 54 * s,
    onClick: cancelFn,
    paint: (g, w, h, { hi }) => drawOutlineButton(g, w, h, "取消", 18 * s, hi),
  });
  createCanvasBtn(panel, {
    id: "ok",
    label: "确定",
    x: pw * 0.53,
    y: 182 * s,
    w: 142 * s,
    h: 54 * s,
    onClick: () => game.executeConfirm(action),
    paint: (g, w, h, { hi }) => drawOutlineButton(g, w, h, "确定", 18 * s, hi, true),
  });
}

/* =========================== SETTINGS (Preferences.swift) =========================== */

export function renderSettings(game, root, box, stageW, stageH) {
  const snap = game.settingsCapture;
  const state = game.store.options;
  const s = box.w / 1280;
  const isFull = Boolean(document.fullscreenElement);

  const bg = document.createElement("canvas");
  bg.className = "jhy-canvas-layer";
  root.appendChild(bg);
  const ctx = setupHiDPI(bg, stageW, stageH);

  if (snap && snap.expanded) {
    ctx.fillStyle = COLORS.ink;
    ctx.fillRect(0, 0, stageW, stageH);
    const previewImg = snap.preview || game.assets.ui.cover;
    if (previewImg) drawPicture(ctx, previewImg, box.x, box.y, box.w, box.h, false);
    if (state.captions) {
      ctx.save();
      ctx.translate(box.x, box.y);
      drawCaption(ctx, snap.line, box.w, box.h, false, game.store.captionScale);
      ctx.restore();
    }
    const rowH = Math.max(44, box.h * 0.088);
    const rw = Math.max(74, 95 * s);
    createCanvasBtn(root, {
      id: "optionsReturn",
      label: "返回",
      x: box.x + box.w * 0.04,
      y: box.y + box.h * 0.118 - rowH / 2,
      w: rw,
      h: rowH,
      onClick: () => game.closeSettings(),
      paint: (c, w, h, { hi }) => {
        pathCutCorners(c, 0, 3, w, h - 6, 7 * s);
        c.fillStyle = "rgba(6,22,21,0.79)";
        c.fill();
        drawSpringSymbol(c, game.assets, "back", w * 0.2, h / 2, 19 * s, hi ? "#fff" : COLORS.gold);
        drawTextLine(c, "返回", w * 0.27, 0, w * 0.73, h, Math.max(16, 22 * s), hi ? "#fff" : COLORS.gold);
      },
    });
    return;
  }

  // Night backdrop
  ctx.fillStyle = "#051412";
  ctx.fillRect(0, 0, stageW, stageH);
  if (game.assets.ui.night) drawPicture(ctx, game.assets.ui.night, 0, 0, stageW, stageH, true, 0.22);
  blendRect(ctx, box.x + box.w * 0.32, 0, stageW - (box.x + box.w * 0.32), stageH, "rgba(7,29,28,0)", "rgba(5,24,21,0.55)", true);

  const x = box.x + box.w * 0.513;
  const right = box.x + box.w * 0.908;
  const span = right - x;
  const top = box.y + box.h * 0.118;
  const rowH = Math.max(44, box.h * 0.088);
  const nameSize = Math.max(17, box.w * 0.019);
  const centers = [0.271, 0.385, 0.499, 0.613, 0.727].map((v) => box.y + v * box.h);

  drawTextLine(ctx, "设置", x - 2 * s, top - box.h * 0.065, span, box.h * 0.13, 51 * s, COLORS.ivory, "left", 7 * s);
  const yy = box.y + box.h * 0.205;
  blendRect(ctx, x, yy, span, Math.max(1, s), "rgba(210,189,134,0.88)", "rgba(210,189,134,0.16)", true);
  drawSpark(ctx, x, yy, 5 * s, COLORS.gold);

  const labels = ["音量", "静音", "显示字幕", "字幕大小", isFull ? "退出全屏" : "全屏"];
  labels.forEach((lbl, i) => {
    drawTextLine(ctx, lbl, x, centers[i] - rowH / 2, span * 0.46, rowH, nameSize, COLORS.ivory, "left", 2 * s);
    if (i < centers.length - 1) {
      ctx.fillStyle = "rgba(193,223,207,0.13)";
      ctx.fillRect(x, (centers[i] + centers[i + 1]) / 2, span, Math.max(0.6, s * 0.74));
    }
  });

  // Live subtitle sample preview on left
  if (state.captions && snap) {
    const header = snap.line === "字幕示例" ? "预览" : "字幕示例";
    drawTextLine(ctx, header, box.x + box.w * 0.03, box.y + box.h * 0.054, box.w * 0.417, box.h * 0.055, Math.max(15, 18 * s), COLORS.gold, "center", 3 * s);
    const ix = box.x + box.w * 0.03 + box.w * 0.2085;
    const iy = box.y + box.h * 0.227;
    drawCaption(ctx, snap.line, box.w, box.h, false, game.store.captionScale, 0.402, { x: ix, y: iy });
  }

  // Return button
  const rw = Math.max(74, 95 * s);
  createCanvasBtn(root, {
    id: "optionsReturn",
    label: "返回",
    x: right - rw,
    y: top - rowH / 2,
    w: rw,
    h: rowH,
    onClick: () => game.closeSettings(),
    paint: (c, w, h, { hi }) => {
      drawSpringSymbol(c, game.assets, "back", w * 0.2, h / 2, 19 * s, hi ? "#fff" : COLORS.gold);
      drawTextLine(c, "返回", w * 0.27, 0, w * 0.73, h, Math.max(16, 22 * s), hi ? "#fff" : COLORS.gold);
    },
  });

  // Volume slider
  const volWrap = document.createElement("div");
  volWrap.className = "vol-wrap";
  volWrap.style.left = `${x + span * 0.37}px`;
  volWrap.style.top = `${centers[0] - rowH / 2}px`;
  volWrap.style.width = `${span * 0.63}px`;
  volWrap.style.height = `${rowH}px`;
  const volCanvas = document.createElement("canvas");
  volWrap.appendChild(volCanvas);
  root.appendChild(volWrap);

  const vw = span * 0.63;
  const paintVol = () => {
    const c = setupHiDPI(volCanvas, vw, rowH);
    const slide = vw * 0.745;
    const pad = Math.max(9, rowH * 0.18);
    const vs = rowH / 48;
    const val = game.store.options.volume;
    const kx = pad + ((slide - 2 * pad) * val) / 100;
    const cy = rowH / 2;

    c.fillStyle = "rgba(135,181,167,0.35)";
    c.fillRect(pad, cy - 1.8 * vs, slide - 2 * pad, 3.6 * vs);
    blendRect(c, pad, cy - 1.8 * vs, Math.max(0, kx - pad), 3.6 * vs, "#78b8a5", "#f8d8a2", true);
    drawSpark(c, pad, cy, 4 * vs, COLORS.gold);
    drawSpark(c, slide - pad, cy, 4 * vs, COLORS.gold);

    const rad = 8 * vs;
    const bg2 = c.createLinearGradient(kx - rad, cy - rad, kx + rad, cy + rad);
    bg2.addColorStop(0, COLORS.ivory);
    bg2.addColorStop(1, "#b4daca");
    c.beginPath();
    c.arc(kx, cy, rad, 0, Math.PI * 2);
    c.fillStyle = bg2;
    c.fill();
    c.strokeStyle = COLORS.gold;
    c.lineWidth = 1.2;
    c.stroke();

    drawTextLine(c, `${val}%`, slide, 0, vw - slide, rowH, Math.max(15, 20 * vs), COLORS.ivory, "right");
  };
  paintVol();

  const updateVolFromX = (clientX, persist = false) => {
    const rect = volWrap.getBoundingClientRect();
    const slide = vw * 0.745;
    const pad = Math.max(9, rowH * 0.18);
    const pct = Math.round((100 * (clientX - rect.left - pad)) / (slide - 2 * pad));
    game.store.options.volume = Math.max(0, Math.min(100, pct));
    game.applyAudio();
    paintVol();
    if (persist) game.store.flushOptions();
  };
  let volDrag = false;
  volWrap.addEventListener("pointerdown", (e) => {
    volDrag = true;
    volWrap.setPointerCapture(e.pointerId);
    updateVolFromX(e.clientX, false);
  });
  volWrap.addEventListener("pointermove", (e) => {
    if (volDrag) updateVolFromX(e.clientX, false);
  });
  volWrap.addEventListener("pointerup", (e) => {
    if (!volDrag) return;
    volDrag = false;
    updateVolFromX(e.clientX, true);
  });

  // Pill toggles helper
  const makeToggle = (id, label, rowIdx, on, act) => {
    const tw = Math.max(64, 80 * s);
    createCanvasBtn(root, {
      id,
      label,
      x: right - tw,
      y: centers[rowIdx] - rowH / 2,
      w: tw,
      h: rowH,
      onClick: act,
      paint: (c, w, h, { hi }) => {
        const sw = Math.min(w - 4, 62 * s);
        const sh = sw * 0.455;
        const sx = w - sw - 1;
        const sy = (h - sh) / 2;
        c.beginPath();
        c.roundRect(sx, sy, sw, sh, sh / 2);
        c.fillStyle = on ? "#418b79" : "#102623";
        c.fill();
        c.strokeStyle = hi ? "#fff" : on ? COLORS.gold : "#739086";
        c.lineWidth = hi ? 2 : 1;
        c.stroke();

        const cx = on ? sx + sw - sh / 2 : sx + sh / 2;
        const cy = h / 2;
        const rad = sh * 0.366;
        const og = c.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
        og.addColorStop(0, on ? COLORS.ivory : "#aebeb6");
        og.addColorStop(1, on ? "#f1ce91" : "#627772");
        c.beginPath();
        c.arc(cx, cy, rad, 0, Math.PI * 2);
        c.fillStyle = og;
        c.fill();
        if (on) drawSpark(c, sx + sh * 0.55, cy, rad * 0.55, COLORS.ivory);
      },
    });
  };

  makeToggle("prefMute", state.muted ? "取消静音" : "静音", 1, state.muted, () => game.adjustOptions((o) => { o.muted = !o.muted; }));
  makeToggle("prefSub", "显示字幕", 2, state.captions, () => game.adjustOptions((o) => { o.captions = !o.captions; }));

  // Subtitle size radios: 小 / 标准 / 大
  ["小", "标准", "大"].forEach((szName, i) => {
    const wd = span * 0.19;
    const lit = state.size === i;
    createCanvasBtn(root, {
      id: `prefSize${i}`,
      label: szName,
      x: right - (3 - i) * wd,
      y: centers[3] - rowH / 2,
      w: wd,
      h: rowH,
      active: lit,
      onClick: () => game.adjustOptions((o) => { o.size = i; }),
      paint: (c, w, h, { hi }) => {
        drawTextLine(c, szName, 0, -2 * s, w, h, Math.max(16, 21 * s), hi ? "#fff" : lit ? COLORS.gold : "#b2cbc2");
        if (lit) {
          const ly = h / 2 + Math.max(13, 17 * s);
          drawFilament(c, w * 0.22, w * 0.78, ly, COLORS.gold);
          drawSpark(c, w / 2, ly, 4 * s, COLORS.ivory);
        }
      },
    });
  });

  makeToggle("prefFull", isFull ? "退出全屏" : "全屏", 4, isFull, () => {
    game.toggleFullscreen();
    setTimeout(() => game.render(), 180);
  });

  // Reset & Preview buttons
  const botY = box.y + box.h * 0.864 - rowH / 2;
  createCanvasBtn(root, {
    id: "optReset",
    label: "恢复默认",
    x: x - 11 * s,
    y: botY,
    w: Math.max(94, 124 * s),
    h: rowH,
    onClick: () => game.resetOptions(),
    paint: (c, w, h, { hi }) => {
      drawTextLine(c, "恢复默认", 0, -2 * s, w, h, Math.max(16, 21 * s), hi ? "#fff" : COLORS.gold, "center", 1.3 * s, true);
      if (hi) {
        c.fillStyle = COLORS.gold;
        c.fillRect(w * 0.18, h * 0.83, w * 0.64, 1);
      }
    },
  });

  createCanvasBtn(root, {
    id: "optPreview",
    label: "预览",
    x: right - 140 * s,
    y: botY,
    w: 140 * s,
    h: rowH,
    onClick: () => {
      if (game.settingsCapture) {
        game.settingsCapture.expanded = true;
        game.render();
      }
    },
    paint: (c, w, h, { hi }) => {
      pathCutCorners(c, 2, h * 0.12, w - 4, h * 0.76, 10 * s);
      c.fillStyle = hi ? "#7e4c2d" : "#482e20";
      c.fill();
      c.strokeStyle = COLORS.gold;
      c.lineWidth = 1;
      c.stroke();
      drawTextLine(c, "预览", 0, -2 * s, w, h, Math.max(16, 21 * s), COLORS.ivory, "center", 2 * s);
    },
  });
}

/* =========================== PROLOGUE OVERLAY (Prologue.swift) =========================== */

export function renderPrologueOverlay(game, root, box) {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = `position:absolute;left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;pointer-events:none;`;
  root.appendChild(canvas);

  const s = box.w / 1280;
  const skipLabel = game.opening.review ? "返回" : "跳过";
  const skipBtn = createCanvasBtn(root, {
    id: "skipOpening",
    label: skipLabel,
    x: box.x + box.w - 133 * s,
    y: box.y + box.h - Math.max(74 * s, 58),
    w: Math.max(82, 98 * s),
    h: Math.max(44, 51 * s),
    onClick: () => game.completeOpening(),
    paint: (c, w, h, { hi }) => {
      const col = hi ? COLORS.paper : "rgba(240,216,168,0.87)";
      drawTextLine(c, skipLabel, -10 * s, 0, w, h, Math.max(15, 18 * s), col, "center", s, true);
      c.strokeStyle = col;
      c.lineWidth = Math.max(1, 1.35 * s);
      const ax = w - 23 * s, ay = h / 2;
      c.beginPath();
      c.moveTo(ax - 5 * s, ay - 6 * s);
      c.lineTo(ax + 1 * s, ay);
      c.lineTo(ax - 5 * s, ay + 6 * s);
      c.stroke();
    },
  });

  return { canvas, skipBtn };
}
