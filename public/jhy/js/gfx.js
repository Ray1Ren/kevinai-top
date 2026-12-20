/**
 * 1:1 HiDPI Canvas 2D rendering helpers ported from Mac 109 Swift UI modules:
 * Design.swift, Voyage.swift, ForkMark.swift, ArchiveArt.swift, Symbol.swift,
 * Water.swift, CornerButtons.swift, Blossom.swift, Touch.swift, Sailing.swift,
 * CinemaControls.swift, BranchMap.swift, Exhibit.swift, Subtitles.swift, Prologue.swift.
 */

export const COLORS = {
  paper: "#fff1d3",
  gold: "#f3d497",
  ink: "#0b191a",
  soft: "#dacdb4",
  ivory: "#fff5de",
  amber: "#f7d495",
  jade: "#123f36",
  rule: "rgba(227, 193, 130, 0.32)",
  luoBody: "#ffeac5",
  luoPale: "#e4bb84",
  luoBrass: "#b18752",
  luoRed: "#d97049",
  luoInk: "#211a11",
  journeyInk: "#10241f",
  journeyMetal: "#edc887",
};

export const FONT_FAMILY = `"STKaiti", "Kaiti SC", "KaiTi", "楷体", "BiauKai", "DFKai-SB", "PingFang SC", "Microsoft YaHei", serif`;

export function rgba(hex, alpha = 1) {
  const r = (hex >> 16) & 255;
  const g = (hex >> 8) & 255;
  const b = hex & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

export function smoothstep(x) {
  const a = Math.min(1, Math.max(0, x));
  return a * a * (3 - 2 * a);
}

export function kaiFont(size, weight = "normal") {
  return `${weight} ${Math.max(10, size).toFixed(2)}px ${FONT_FAMILY}`;
}

export function setupHiDPI(canvas, cssW, cssH) {
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(cssW));
  const h = Math.max(1, Math.round(cssH));
  const bw = Math.max(1, Math.round(w * dpr));
  const bh = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

export function fitRect(x, y, w, h, aspect = 16 / 9) {
  const fw = Math.min(w, h * aspect);
  const fh = fw / aspect;
  return { x: x + (w - fw) / 2, y: y + (h - fh) / 2, w: fw, h: fh };
}

export function blendRect(ctx, x, y, w, h, colorA, colorB, horizontal = false) {
  const g = horizontal
    ? ctx.createLinearGradient(x, y, x + w, y)
    : ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, colorA);
  g.addColorStop(1, colorB);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export function drawPicture(ctx, img, x, y, w, h, cover = false, align = 0.5) {
  if (!img || !img.complete || !img.naturalWidth || w <= 0 || h <= 0) return;
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  const scale = cover ? Math.max(w / sw, h / sh) : Math.min(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  const dx = x + (w - dw) * align;
  const dy = y + (h - dh) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

export function measureTracked(ctx, text, tracking = 0) {
  if (!text) return 0;
  if (!tracking) return ctx.measureText(text).width;
  const chars = [...text];
  let total = 0;
  for (let i = 0; i < chars.length; i++) {
    total += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) total += tracking;
  }
  return total;
}

export function drawTextLine(
  ctx,
  text,
  x,
  y,
  w,
  h,
  size,
  color = COLORS.paper,
  align = "center",
  tracking = 0,
  shadow = false
) {
  if (!text) return;
  ctx.save();
  ctx.font = kaiFont(size);
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  if (shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.92)";
    ctx.shadowBlur = Math.max(3, size * 0.16);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.5;
  }
  const cy = y + h / 2 + size * 0.03;
  if (!tracking) {
    ctx.textAlign = align;
    const tx = align === "left" ? x : align === "right" ? x + w : x + w / 2;
    ctx.fillText(text, tx, cy);
  } else {
    const total = measureTracked(ctx, text, tracking);
    let cx = align === "left" ? x : align === "right" ? x + w - total : x + (w - total) / 2;
    ctx.textAlign = "left";
    for (const ch of [...text]) {
      ctx.fillText(ch, cx, cy);
      cx += ctx.measureText(ch).width + tracking;
    }
  }
  ctx.restore();
}

export function pathCutCorners(ctx, x, y, w, h, d) {
  const c = Math.min(d, w / 3, h / 3);
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

export function pathFolio(ctx, x, y, w, h, d) {
  const r = Math.min(d, w / 3, h / 2.2);
  const l = x, t = y, rx = x + w, by = y + h;
  const qc = (ax, ay, cx, cy) => ctx.bezierCurveTo(cx, cy, cx, cy, ax, ay);
  ctx.beginPath();
  ctx.moveTo(l + r, t);
  ctx.lineTo(rx - r, t);
  qc(rx - r * 0.6, t + r * 0.5, rx - r * 0.84, t + r * 0.48);
  qc(rx, t + r, rx - r * 0.11, t + r * 0.55);
  ctx.lineTo(rx, by - r);
  qc(rx - r * 0.6, by - r * 0.5, rx - r * 0.11, by - r * 0.55);
  qc(rx - r, by, rx - r * 0.84, by - r * 0.48);
  ctx.lineTo(l + r, by);
  qc(l + r * 0.6, by - r * 0.5, l + r * 0.84, by - r * 0.48);
  qc(l, by - r, l + r * 0.11, by - r * 0.55);
  ctx.lineTo(l, t + r);
  qc(l + r * 0.6, t + r * 0.5, l + r * 0.11, t + r * 0.55);
  qc(l + r, t, l + r * 0.84, t + r * 0.48);
  ctx.closePath();
}

export function pathJourneyWindow(ctx, x, y, w, h, k) {
  const d = Math.min(k, h / 3, w / 3);
  const rx = x + w, by = y + h;
  ctx.beginPath();
  ctx.moveTo(x + d, y);
  ctx.lineTo(rx - d, y);
  const corner = (ox, oy, ux, uy, vx, vy) => {
    const at = (a, b) => [ox + ux * d * a + vx * d * b, oy + uy * d * a + vy * d * b];
    const [p1x, p1y] = at(0.68, 0);
    const [p2x, p2y] = at(0.68, 0.26);
    const [e1x, e1y] = at(0.47, 0.29);
    ctx.bezierCurveTo(p1x, p1y, p2x, p2y, e1x, e1y);
    const [p3x, p3y] = at(0.11, 0.34);
    const [p4x, p4y] = at(0, 0.52);
    const [e2x, e2y] = at(0, 1);
    ctx.bezierCurveTo(p3x, p3y, p4x, p4y, e2x, e2y);
  };
  corner(rx, y, -1, 0, 0, 1);
  ctx.lineTo(rx, by - d);
  corner(rx, by, 0, -1, -1, 0);
  ctx.lineTo(x + d, by);
  corner(x, by, 1, 0, 0, -1);
  ctx.lineTo(x, y + d);
  corner(x, y, 0, 1, 1, 0);
  ctx.closePath();
}

export function pathLeaf(ctx, x, y, w, h) {
  const pt = (px, py) => [x + px * w, y + py * h];
  const cv = (a, b, c, d, ex, ey) => {
    const [x1, y1] = pt(a, b), [x2, y2] = pt(c, d), [x3, y3] = pt(ex, ey);
    ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
  };
  ctx.beginPath();
  const [sx, sy] = pt(0.032, 0.57);
  ctx.moveTo(sx, sy);
  cv(0.084, 0.22, 0.19, 0.055, 0.36, 0.032);
  cv(0.56, 0.005, 0.77, -0.023, 0.921, 0.023);
  cv(0.944, 0.032, 0.951, 0.074, 0.969, 0.082);
  cv(0.994, 0.093, 0.991, 0.132, 0.994, 0.23);
  cv(1.002, 0.46, 1.005, 0.72, 0.963, 0.816);
  cv(0.914, 0.968, 0.833, 0.991, 0.657, 0.976);
  cv(0.49, 0.964, 0.329, 1.081, 0.176, 0.98);
  cv(0.068, 0.95, 0.002, 0.796, 0.032, 0.57);
  ctx.closePath();
}

export function drawSpark(ctx, x, y, d, color = COLORS.gold) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - d);
  ctx.bezierCurveTo(x, y, x, y, x + d, y);
  ctx.bezierCurveTo(x, y, x, y, x, y + d);
  ctx.bezierCurveTo(x, y, x, y, x - d, y);
  ctx.bezierCurveTo(x, y, x, y, x, y - d);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawFilament(ctx, x1, x2, y, color = COLORS.gold) {
  const len = Math.abs(x2 - x1);
  if (len <= 1) return;
  const sx = Math.min(x1, x2);
  const g = ctx.createLinearGradient(sx, y, sx + len, y);
  g.addColorStop(0, "rgba(243,212,151,0)");
  g.addColorStop(0.5, color);
  g.addColorStop(1, "rgba(243,212,151,0)");
  ctx.fillStyle = g;
  ctx.fillRect(sx, y, len, 1);
}

export function drawBloom(ctx, x, y, radius, color = COLORS.gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.85, radius * 0.066);
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0.2 * radius);
    ctx.bezierCurveTo(-0.14 * radius, 0.48 * radius, -0.55 * radius, radius, 0, 0.96 * radius);
    ctx.bezierCurveTo(0.55 * radius, radius, 0.14 * radius, 0.48 * radius, 0, 0.2 * radius);
    ctx.stroke();
    ctx.rotate(Math.PI / 4);
  }
  ctx.restore();
}

export function drawOrnament(ctx, x, y, s) {
  drawBloom(ctx, x, y, 15 * s);
  blendRect(ctx, x - 120 * s, y, 94 * s, 1, "rgba(243,212,151,0)", COLORS.gold, true);
  blendRect(ctx, x + 26 * s, y, 94 * s, 1, COLORS.gold, "rgba(243,212,151,0)", true);
}

export function drawGlow(ctx, x, y, r, color) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawOval(ctx, cx, cy, w, h, color, stroke = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, w / 2), Math.max(0.1, h / 2), 0, 0, Math.PI * 2);
  if (stroke > 0) {
    ctx.strokeStyle = color;
    ctx.lineWidth = stroke;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

export function drawLuoFlower(ctx, x, y, radius, angle = 0, fresh = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(radius / 20, radius / 20);
  for (let k = 0; k < 5; k++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-6, -4, -14, -20, 0, -19);
    ctx.bezierCurveTo(9, -22, 12, -6, 0, 0);
    const g = ctx.createLinearGradient(0, -20, 0, 0);
    g.addColorStop(0, fresh ? "#c75136" : "#fff9ec");
    g.addColorStop(1, fresh ? "#9c2e23" : k % 2 === 0 ? "#e5998b" : "#efb4a5");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,235,200,0.85)";
    ctx.lineWidth = 0.45;
    ctx.stroke();
    ctx.rotate((Math.PI * 2) / 5);
  }
  drawOval(ctx, 0, 0, 4, 4, "#fddf9e");
  ctx.restore();
}

// Voyage 1254x1254 sprite atlas (exact regions from Voyage.swift)
const VOYAGE_KEYS = ["flower", "save", "subtitles", "full", "play", "pause", "path", "book", "people"];
const VOYAGE_REGIONS = [
  [37, 45, 388, 379],
  [26, 85, 391, 367],
  [29, 103, 386, 364],
  [58, 49, 365, 361],
  [90, 56, 348, 360],
  [91, 57, 330, 352],
  [37, 22, 387, 378],
  [25, 68, 398, 346],
  [80, 19, 378, 378],
];
const VOYAGE_BIAS = {
  flower: [-0.009, -0.038],
  subtitles: [0, 0.041],
  play: [0.056, 0],
  people: [0.045, 0],
};

export function isVoyageKey(key) {
  return VOYAGE_KEYS.includes(key) || key === "ship";
}

export function drawVoyage(ctx, assets, key, cx, cy, size, lit = false, dim = false) {
  if (key === "path") {
    const forkImg = assets.ui.fork;
    if (forkImg && forkImg.complete && forkImg.naturalWidth) {
      const w = size * 1.01;
      const h = (w * forkImg.naturalHeight) / forkImg.naturalWidth;
      ctx.save();
      const factor = size / 48;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = factor;
      ctx.shadowBlur = factor * (lit ? 5.2 : 3.0);
      ctx.shadowColor = lit ? "#ffce74" : "rgba(22,10,2,0.97)";
      ctx.drawImage(forkImg, cx - w / 2, cy - h / 2, w, h);
      ctx.restore();
      return;
    }
  }
  const atlas = assets.ui.voyage;
  if (!atlas || !atlas.complete || !atlas.naturalWidth) return;
  const idx = VOYAGE_KEYS.indexOf(key === "ship" ? "path" : key);
  if (idx < 0) return;
  const [l, t, r, b] = VOYAGE_REGIONS[idx];
  const sx = (idx % 3) * 418 + l - 5;
  const sy = Math.floor(idx / 3) * 418 + t - 5;
  const sw = r - l + 11;
  const sh = b - t + 11;
  const factor = size / Math.max(sw, sh);
  const dw = sw * factor;
  const dh = sh * factor;
  const [bx, by] = VOYAGE_BIAS[key] || [0, 0];
  const dx = cx - dw / 2 + size * bx;
  const dy = cy - dh / 2 + size * by;

  ctx.save();
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;
  ctx.shadowBlur = Math.max(1.5, size * 0.068);
  ctx.shadowColor = "rgba(18,10,2,0.94)";
  if (lit) {
    ctx.drawImage(atlas, sx, sy, sw, sh, dx, dy, dw, dh);
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = size * 0.11;
    ctx.shadowColor = "rgba(255,222,152,0.9)";
  }
  ctx.globalAlpha = dim ? 0.53 : 1;
  ctx.drawImage(atlas, sx, sy, sw, sh, dx, dy, dw, dh);
  if (dim) {
    ctx.globalAlpha = 1;
    ctx.shadowColor = "transparent";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(dx + 1, dy + dh + 1);
    ctx.lineTo(dx + dw - 1, dy - 1);
    ctx.strokeStyle = "#231509";
    ctx.lineWidth = Math.max(3, size * 0.12);
    ctx.stroke();
    ctx.strokeStyle = COLORS.ivory;
    ctx.lineWidth = Math.max(1.6, size * 0.065);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSpringSymbol(ctx, assets, id, cx, cy, size, shade = COLORS.gold, lit = false) {
  const mapped = id === "subtitlesOff" ? "subtitles" : id;
  if (isVoyageKey(mapped)) {
    drawVoyage(ctx, assets, mapped, cx, cy, size, lit, id === "subtitlesOff");
    return;
  }
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 32, size / 32);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 2.15;
  ctx.strokeStyle = shade;
  ctx.fillStyle = shade;

  if (id === "again") {
    ctx.beginPath();
    ctx.moveTo(7, 9);
    ctx.quadraticCurveTo(17, -1, 26, 10);
    ctx.quadraticCurveTo(33, 24, 18, 28);
    ctx.quadraticCurveTo(7, 30, 5, 19);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5, 4);
    ctx.lineTo(4, 14);
    ctx.lineTo(14, 12);
    ctx.closePath();
    ctx.fill();
  } else if (id === "back") {
    ctx.beginPath();
    ctx.moveTo(27, 16);
    ctx.lineTo(4, 16);
    ctx.moveTo(13, 7);
    ctx.lineTo(4, 16);
    ctx.lineTo(13, 25);
    ctx.stroke();
  } else if (id === "star" || id === "bookmark.fill") {
    ctx.beginPath();
    ctx.moveTo(8, 4);
    ctx.lineTo(24, 4);
    ctx.lineTo(24, 28);
    ctx.lineTo(16, 22);
    ctx.lineTo(8, 28);
    ctx.closePath();
    if (id === "bookmark.fill") {
      ctx.fill();
    } else {
      ctx.stroke();
      drawSpark(ctx, 16, 13, 6, shade);
    }
  } else if (id === "close") {
    ctx.beginPath();
    ctx.moveTo(7, 7);
    ctx.lineTo(25, 25);
    ctx.moveTo(7, 25);
    ctx.lineTo(25, 7);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCornerMedallion(ctx, assets, w, h, title, hot = false) {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  const unit = Math.min(w, h) / 58;
  ctx.scale(unit, unit);

  ctx.beginPath();
  for (let i = 0; i <= 160; i++) {
    const a = (i * Math.PI * 2) / 160;
    const d = 25.8 + 1.35 * Math.cos(8 * a);
    const vx = Math.cos(a) * d;
    const vy = Math.sin(a) * d;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();

  ctx.save();
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1.5;
  ctx.shadowBlur = 4;
  ctx.shadowColor = "rgba(18,12,4,0.85)";
  ctx.fillStyle = hot ? "rgba(17,25,22,0.92)" : "rgba(17,25,22,0.71)";
  ctx.fill();
  ctx.restore();

  const line = hot ? COLORS.ivory : "#ffdf9b";
  ctx.strokeStyle = hot ? line : "rgba(255,223,155,0.78)";
  ctx.lineWidth = hot ? 1.55 : 0.95;
  ctx.stroke();

  if (hot) ctx.scale(1.055, 1.055);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.shadowColor = hot ? "rgba(217,144,48,0.7)" : "rgba(217,144,48,0.38)";
  ctx.shadowBlur = hot ? 4 : 1.5;

  if (title === "设置") {
    ctx.beginPath();
    const pts = [
      [-0.37, 12.7],
      [-0.235, 12.7],
      [-0.157, 16.6],
      [0.157, 16.6],
      [0.235, 12.7],
      [0.37, 12.7],
    ];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      for (let j = 0; j < pts.length; j++) {
        const vx = Math.cos(a + pts[j][0]) * pts[j][1];
        const vy = Math.sin(a + pts[j][0]) * pts[j][1];
        if (i === 0 && j === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (title === "主页") {
    ctx.beginPath();
    ctx.moveTo(-17, -2);
    ctx.quadraticCurveTo(-9, -3.5, 0, -14);
    ctx.quadraticCurveTo(9, -3.5, 17, -2);
    ctx.moveTo(-12, -3);
    ctx.lineTo(-12, 12);
    ctx.moveTo(12, -3);
    ctx.lineTo(12, 12);
    ctx.moveTo(-15, 12);
    ctx.lineTo(15, 12);
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -16);
    ctx.stroke();
    ctx.strokeRect(-4, 1, 8, 11);
  } else {
    drawSpringSymbol(ctx, assets, title === "存档" ? "save" : "path", 0, 0, 32, line, hot);
  }
  ctx.restore();
}

export function drawScrollChoice(ctx, assets, w, h, strip, fontSize, name, progress, glow, press) {
  if (progress <= 0.005) return;
  const s = strip / 61;
  const sh = strip * 0.89;
  const mid = h / 2 - glow * 1.7 * s + press * 2.5 * s;
  const usableW = (w - 8 * s) * (1 - press * 0.038);
  const half = Math.max(sh * 0.5, usableW * 0.5 * (1 - Math.pow(1 - progress, 1.5)));
  const fx = w / 2 - half;
  const fy = mid - sh / 2;
  const fw = half * 2;

  ctx.save();
  ctx.globalAlpha = Math.min(1, progress * 4);

  pathFolio(ctx, fx, fy, fw, sh, 12 * s);
  ctx.save();
  ctx.shadowColor = `rgba(233,185,97,${0.24 + 0.49 * glow})`;
  ctx.shadowBlur = (3 + glow * 6) * s;
  const wash = ctx.createLinearGradient(fx, fy, fx, fy + sh);
  wash.addColorStop(0, "rgba(69,32,22,0.94)");
  wash.addColorStop(0.5, "rgba(98,40,25,0.88)");
  wash.addColorStop(1, "rgba(49,23,17,0.94)");
  ctx.fillStyle = wash;
  ctx.fill();
  ctx.restore();

  if (glow > 0.01) {
    ctx.save();
    pathFolio(ctx, fx, fy, fw, sh, 12 * s);
    ctx.clip();
    const hg = ctx.createLinearGradient(fx, fy, fx + fw, fy + sh * 0.25);
    hg.addColorStop(0, `rgba(174,61,28,${glow * 0.83})`);
    hg.addColorStop(0.5, `rgba(229,125,49,${glow * 0.61})`);
    hg.addColorStop(1, `rgba(133,39,26,${glow * 0.8})`);
    ctx.fillStyle = hg;
    ctx.fillRect(fx, fy, fw, sh);
    ctx.restore();
  }

  const bright = glow > 0.5 ? COLORS.ivory : "#ffdc95";
  pathFolio(ctx, fx, fy, fw, sh, 12 * s);
  ctx.strokeStyle = bright;
  ctx.lineWidth = Math.max(0.8, 1.12 * s);
  ctx.stroke();

  pathFolio(ctx, fx + 3 * s, fy + 3 * s, Math.max(1, fw - 6 * s), Math.max(1, sh - 6 * s), 10 * s);
  ctx.strokeStyle = `rgba(255,220,149,${0.42 + glow * 0.25})`;
  ctx.lineWidth = Math.max(0.55, 0.64 * s);
  ctx.stroke();

  ctx.font = kaiFont(fontSize);
  const textW = ctx.measureText(name).width;
  const gap = (fw - textW) * 0.5;

  if (progress > 0.32) {
    ctx.save();
    pathFolio(ctx, fx, fy, fw, sh, 12 * s);
    ctx.clip();
    const phase = smoothstep((progress - 0.32) / 0.65);
    ctx.globalAlpha *= phase;
    drawTextLine(ctx, name, fx, fy + 3 * s * (1 - phase), fw, sh, fontSize, glow > 0.5 ? "#ffffff" : COLORS.ivory, "center", 0, true);
    ctx.restore();
  }

  for (const side of [-1, 1]) {
    const cx = w / 2 + side * (half - 0.8 * s);
    drawVoyage(ctx, assets, "flower", cx, mid, (12.5 + glow * 3.3) * s, glow > 0.6);
    if (gap > 29 * s) drawSpark(ctx, cx - side * 15 * s, mid, 3.1 * s, bright);
  }
  ctx.restore();
}

export function drawTouchSeal(ctx, w, h, isCup, hi, elapsed, reduced) {
  ctx.save();
  const s = w / 134;
  const fw = 128 * s, fh = 48 * s;
  const fx = (w - fw) / 2, fy = (h - fh) / 2;
  const light = hi ? COLORS.ivory : COLORS.gold;
  const tint = reduced ? 0.45 : (1 - Math.cos(elapsed * 2.6)) / 2;
  ctx.globalAlpha = reduced ? 1 : 0.42 + 0.58 * smoothstep(elapsed / 0.2);

  pathFolio(ctx, fx, fy, fw, fh, 14 * s);
  ctx.save();
  ctx.shadowOffsetY = 1.6 * s;
  ctx.shadowBlur = 6 * s;
  ctx.shadowColor = "rgba(22,13,7,0.84)";
  const g = ctx.createLinearGradient(fx, fy, fx, fy + fh);
  g.addColorStop(0, hi ? "rgba(44,96,80,0.98)" : "rgba(32,69,60,0.98)");
  g.addColorStop(1, "rgba(12,38,34,0.97)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = light;
  ctx.lineWidth = Math.max(1, 1.3 * s);
  ctx.stroke();

  pathFolio(ctx, fx + 3.6 * s, fy + 3.6 * s, fw - 7.2 * s, fh - 7.2 * s, 11 * s);
  ctx.strokeStyle = "rgba(243,212,151,0.54)";
  ctx.lineWidth = Math.max(0.5, 0.6 * s);
  ctx.stroke();

  for (const sign of [-1, 1]) {
    const sx = w / 2 + sign * 44 * s;
    drawSpark(ctx, sx, h / 2, (4.0 + tint * 1.6) * s, light);
    drawOval(ctx, sx, h / 2, 2.7 * s, 2.7 * s, COLORS.ivory);
  }
  drawTextLine(ctx, isCup ? "接过" : "带走", fx, fy, fw, fh, 25 * s, COLORS.ivory, "center", 3 * s);
  ctx.restore();
}

export function drawTouchPendant(ctx, assets, spot, boxW, boxH, elapsed, hover, closing) {
  const isCup = spot.key === "cup";
  const x = (spot.x * boxW) / 100;
  const y = (spot.y * boxH) / 100;
  const s = Math.max(0.7, boxW / 1280);
  const dur = closing ? spot.trailMS / 1000 : 0.4;
  const t = smoothstep(elapsed / dur);
  const alpha = closing ? 1 - t : hover ? 1 : Math.max(0.52, 1 - smoothstep((elapsed - 0.36) / 0.6));
  const end = closing ? 1 - t : t;
  const sealY = (spot.sealY * boxH) / 100;
  const sealW = Math.max(86, boxH * 0.186);
  const top = sealY + (24 * sealW) / 134;
  const stop = y - boxH * (isCup ? 0.07 : 0.061);
  const cy = top + Math.max(0, stop - top - 4 * s) * end;
  if (cy <= top) return;

  ctx.save();
  ctx.strokeStyle = `rgba(255,223,160,${alpha})`;
  ctx.lineWidth = (hover ? 1.8 : 1.25) * s;
  ctx.lineCap = "round";
  ctx.shadowColor = "rgba(255,195,120,0.85)";
  ctx.shadowBlur = 3 * s;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, cy);
  ctx.stroke();

  const glow = closing ? 0 : (1 - Math.cos(elapsed * 3.0)) / 2;
  const fSize = (hover ? 17 : 14 + glow * 2) * s;
  ctx.globalAlpha = Math.max(0, end);
  drawVoyage(ctx, assets, "flower", x, cy, fSize, hover);
  ctx.restore();
}

export function drawRibbon(ctx, assets, w, h, title, symbol, fontSize, hi) {
  const x = h * 0.51;
  const y = h * 0.5;
  const small = w <= h * 1.1;
  const borderColor = hi ? "rgba(255,218,140,1)" : "rgba(255,218,140,0.88)";

  if (!small) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, h * 0.18);
    ctx.bezierCurveTo(w * 0.5, h * 0.1, w * 0.72, h * 0.25, w, h * 0.14);
    ctx.lineTo(w, h * 0.82);
    ctx.bezierCurveTo(w * 0.71, h * 0.72, w * 0.58, h * 0.97, x, h * 0.86);
    ctx.closePath();
    const g = ctx.createLinearGradient(x, 0, w, 0);
    g.addColorStop(0, "rgba(160,65,28,0.93)");
    g.addColorStop(0.35, "rgba(65,33,28,0.94)");
    g.addColorStop(0.75, "rgba(33,25,21,0.82)");
    g.addColorStop(1, "rgba(40,23,16,0.40)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = hi ? "rgba(255,218,140,0.85)" : "rgba(255,218,140,0.44)";
    ctx.lineWidth = hi ? 1.5 : 0.75;
    ctx.stroke();

    for (const [phase, alpha] of [[0.0, 0.62], [0.35, 0.33]]) {
      ctx.beginPath();
      ctx.moveTo(x * 0.5, h * 0.82);
      ctx.bezierCurveTo(w * 0.36, h * (1.09 - phase), w * 0.58, h * (0.58 + phase), w, h * (0.88 - phase * 0.18));
      ctx.strokeStyle = `rgba(255,218,140,${alpha})`;
      ctx.lineWidth = Math.max(0.7, h * 0.012);
      ctx.stroke();
    }
    ctx.restore();
  }

  const iconSize = h * (symbol === "book" ? 0.77 : 0.72) * (hi ? 1.075 : 1);
  drawVoyage(ctx, assets, symbol, x, y, iconSize, hi);

  if (!small) {
    const lines = title.split(" · ");
    const tx = h * 1.02;
    const tw = w - tx - h * 0.24;
    const fs = Math.min(fontSize, tw / (Math.max(1, lines[0].length) * 1.05));
    drawTextLine(ctx, lines[0], tx, lines.length > 1 ? h * 0.16 : 0, tw, lines.length > 1 ? h * 0.36 : h, fs, hi ? "#fff" : COLORS.paper, "left", fs * 0.018, true);
    if (lines.length > 1) {
      drawTextLine(ctx, lines[1], tx, h * 0.51, tw, h * 0.3, Math.min(fs * 0.77, tw / Math.max(1, lines[1].length)), COLORS.gold, "left", 0, true);
    }
  }
}

export function drawSailing(ctx, assets, handleX, waterY, size, seconds, lit, pad, usable, reduced) {
  const t = reduced ? 0 : seconds;
  const phase = t * ((2 * Math.PI) / 3.7);
  const lift = size * (Math.sin(phase) * 0.036 + Math.sin(phase * 1.62) * 0.009);
  const pitch = Math.sin(phase + 0.38) * 0.034 + Math.sin(phase * 1.62 + 0.3) * 0.01;

  ctx.save();
  ctx.translate(handleX, waterY);

  // Wake ripples
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad - handleX, -size, usable, size * 2);
  ctx.clip();
  for (let row = 0; row < 3; row++) {
    const length = size * (row === 0 ? 2.05 : row === 1 ? 1.58 : 0.98);
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const u = i / 36;
      const wy = (row - 1) * size * 0.11;
      const dist = Math.sin(10.8 * u - phase * (2 + row * 0.31) + row * 1.3) * size * 0.048;
      const ax = -0.14 * size - length * u;
      const ay = wy + lift * (1 - u) + dist * (1 - 0.6 * u);
      if (i === 0) ctx.moveTo(ax, ay);
      else ctx.lineTo(ax, ay);
    }
    const g = ctx.createLinearGradient(-length - 0.14 * size, 0, -0.14 * size, 0);
    const hue = row === 1 ? "75,199,191" : "255,239,188";
    g.addColorStop(0, `rgba(${hue},0)`);
    g.addColorStop(1, `rgba(${hue},0.95)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(1, size * (row === 1 ? 0.083 : 0.053));
    ctx.lineCap = "round";
    ctx.stroke();
  }
  ctx.restore();

  ctx.translate(0, lift);
  if (t > 0) ctx.rotate(pitch);
  drawVoyage(ctx, assets, "ship", 0, -size * 0.297, size, lit);
  ctx.restore();
}

export function drawLuoBackdrop(ctx, assets, w, h, spread, style) {
  const s = spread.s;
  ctx.fillStyle = "#091710";
  ctx.fillRect(0, 0, w, h);

  const bgKey = style === "path" ? "river" : style === "empty" ? "night" : "dusk";
  const img = assets.getPlate(bgKey) || assets.getPlate("night");
  if (img) {
    const shift = bgKey === "dusk" ? Math.max(w * 0.056, (h * 1.78 - w) * 0.16) : 0;
    drawPicture(ctx, img, -shift, -shift * 0.3, w + shift, h + shift * 0.6, true, 0);
  }
  blendRect(ctx, 0, 0, w, h, style === "path" ? "rgba(12,16,14,0.28)" : "rgba(12,16,14,0.34)", style === "path" ? "rgba(12,22,20,0.61)" : "rgba(12,22,20,0.25)", true);
  blendRect(ctx, 0, 0, Math.max(165 * s, w * 0.18), h, "rgba(7,18,15,0.85)", "rgba(6,16,12,0)", true);

  if (style === "empty") return;
  if (style === "path") {
    ctx.fillStyle = "rgba(10,24,21,0.43)";
    ctx.fillRect(0, 0, w, h);
    return;
  }

  const lf = spread.leaf;
  ctx.save();
  pathLeaf(ctx, lf.x, lf.y, lf.w, lf.h);
  ctx.save();
  ctx.shadowOffsetY = 10 * s;
  ctx.shadowBlur = 25 * s;
  ctx.shadowColor = "rgba(13,11,7,0.45)";
  ctx.fillStyle = "rgba(35,23,21,0.33)";
  ctx.fill();
  ctx.restore();

  ctx.save();
  pathLeaf(ctx, lf.x, lf.y, lf.w, lf.h);
  ctx.clip();
  const g = ctx.createLinearGradient(lf.x, lf.y, lf.x + lf.w, lf.y + lf.h * 0.15);
  g.addColorStop(0, "rgba(24,68,58,0.52)");
  g.addColorStop(0.37, "rgba(45,35,25,0.84)");
  g.addColorStop(0.75, "rgba(68,37,25,0.92)");
  g.addColorStop(1, "rgba(31,36,26,0.88)");
  ctx.fillStyle = g;
  ctx.fillRect(lf.x, lf.y, lf.w, lf.h);

  const silk = assets.getPlate("silk");
  if (silk) {
    ctx.save();
    ctx.globalAlpha = 0.055;
    drawPicture(ctx, silk, lf.x, lf.y, lf.w, lf.h, true);
    ctx.restore();
  }
  drawGlow(ctx, lf.x + lf.w, lf.y, lf.h * 0.46, "rgba(240,174,87,0.22)");
  ctx.restore();

  pathLeaf(ctx, lf.x + 7 * s, lf.y + 6 * s, lf.w - 14 * s, lf.h - 12 * s);
  ctx.strokeStyle = "rgba(234,202,133,0.32)";
  ctx.lineWidth = Math.max(0.5, 0.65 * s);
  ctx.stroke();

  pathLeaf(ctx, lf.x, lf.y, lf.w, lf.h);
  const rim = ctx.createLinearGradient(lf.x, lf.y + lf.h, lf.x + lf.w, lf.y);
  rim.addColorStop(0, "rgba(245,198,133,0.14)");
  rim.addColorStop(0.3, "rgba(180,137,75,0.52)");
  rim.addColorStop(0.55, "rgba(255,219,143,0.94)");
  rim.addColorStop(0.8, "rgba(189,128,55,0.52)");
  rim.addColorStop(1, "rgba(255,227,170,1)");
  ctx.strokeStyle = rim;
  ctx.lineWidth = Math.max(0.9, 1.3 * s);
  ctx.stroke();

  // Red fibre beneath leaf
  const by = lf.y + lf.h - 5 * s;
  for (let j = 0; j <= 2; j++) {
    const rise = j * 6 * s;
    ctx.beginPath();
    ctx.moveTo(lf.x + 0.03 * lf.w, by - 49 * s + rise);
    ctx.bezierCurveTo(
      lf.x + 0.17 * lf.w,
      by + 59 * s - rise,
      lf.x + 0.33 * lf.w,
      by - 4 * s + rise,
      lf.x + lf.w * 0.61,
      by - 1 + rise * 0.17
    );
    ctx.lineWidth = (j === 1 ? 1.25 : 0.55) * s;
    ctx.strokeStyle = j === 1 ? "rgba(209,91,53,0.75)" : "rgba(251,216,140,0.62)";
    ctx.stroke();
  }
  ctx.restore();
}

export function drawAlbumMount(ctx, assets, key, zone, scale) {
  const meta = assets.plateMeta(key);
  const img = assets.getPlate(key);
  if (!meta || !img || !img.complete || !img.naturalWidth) return;

  if (meta.alpha) {
    const r = fitRect(zone.x, zone.y, zone.w, zone.h, meta.pixels[0] / meta.pixels[1]);
    // Use an offscreen canvas so destination-in bottom fade only affects the portrait
    const off = document.createElement("canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    off.width = Math.max(1, Math.round(r.w * dpr));
    off.height = Math.max(1, Math.round(r.h * dpr));
    const octx = off.getContext("2d");
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    octx.drawImage(img, 0, 0, r.w, r.h);
    if (key === "tang") {
      octx.globalCompositeOperation = "destination-in";
      const g = octx.createLinearGradient(0, 0, 0, r.h);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(0.89, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      octx.fillStyle = g;
      octx.fillRect(0, 0, r.w, r.h);
    }
    ctx.save();
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 2;
    ctx.shadowBlur = r.h * 0.027;
    ctx.shadowColor = "rgba(19,13,6,0.52)";
    ctx.drawImage(off, r.x, r.y, r.w, r.h);
    ctx.restore();
    return;
  }

  // Frame inside zone without cropping
  const box = fitRect(zone.x, zone.y, zone.w, zone.h, meta.pixels[0] / meta.pixels[1]);
  const dx = Math.min(zone.x + zone.w - (box.x + box.w), Math.max(zone.x - box.x, (0.5 - meta.focus[0]) * box.w));
  const dy = Math.min(zone.y + zone.h - (box.y + box.h), Math.max(zone.y - box.y, (0.5 - meta.focus[1]) * box.h));
  const r = { x: box.x + dx, y: box.y + dy, w: box.w, h: box.h };

  const [ax, ay, aw, ah] = meta.safe;
  const left = Math.min(r.w * 0.19, r.w * ax * 1.9);
  const right = Math.min(r.w * 0.19, r.w * (1 - (ax + aw)) * 1.9);
  const top = Math.min(r.h * 0.36, r.h * ay * 1.9);
  const bottom = Math.min(r.h * 0.36, r.h * (1 - (ay + ah)) * 1.9);
  const x = r.x, y = r.y, u = r.x + r.w, v = r.y + r.h;
  const midX = x + r.w / 2, midY = y + r.h / 2;

  const traceShell = () => {
    ctx.beginPath();
    ctx.moveTo(x + left, y);
    ctx.bezierCurveTo(midX, y + top * 0.24, midX, y, u - right, y);
    ctx.bezierCurveTo(u - right * 0.08, y, u, y + top * 0.16, u, y + top);
    ctx.bezierCurveTo(u - right * 0.13, v - bottom * 0.4, u, v, u - right, v);
    ctx.bezierCurveTo(midX, v, x, v, x, v - bottom);
    ctx.bezierCurveTo(x, midY, x, y, x + left, y);
    ctx.closePath();
  };

  ctx.save();
  ctx.save();
  traceShell();
  ctx.clip();
  drawPicture(ctx, img, r.x, r.y, r.w, r.h, false);
  ctx.restore();

  traceShell();
  ctx.strokeStyle = "rgba(228,187,132,0.65)";
  ctx.lineWidth = Math.max(0.7, 1.1 * scale);
  ctx.stroke();
  ctx.restore();
}

export function drawJourneySky(ctx, assets, w, h, s) {
  ctx.fillStyle = COLORS.journeyInk;
  ctx.fillRect(0, 0, w, h);

  const silk = assets.getPlate("travel-silk");
  if (silk) drawPicture(ctx, silk, 0, 0, w, h, true, 0);

  const city = assets.getPlate("city");
  if (city) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    drawPicture(ctx, city, 0, 0, w, h, true, 0.46);
    ctx.restore();
  }

  blendRect(ctx, 0, 0, w, h, "rgba(7,24,17,0.42)", "rgba(6,71,51,0.42)", true);
  blendRect(ctx, 0, 0, w, h * 0.32, "rgba(6,24,20,0.94)", "rgba(9,26,21,0)");
  blendRect(ctx, 0, h * 0.57, w, h * 0.43, "rgba(8,25,17,0)", "rgba(6,25,19,0.97)");
  drawGlow(ctx, w * 0.69, h * 0.39, w * 0.39, "rgba(129,226,189,0.25)");
  drawGlow(ctx, w * 0.59, h * 0.66, w * 0.34, "rgba(226,195,116,0.13)");

  // Golden dust particles (deterministic seed matching BranchMap.swift)
  let seed = 2494 >>> 0;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 12) / 1048576;
  };
  for (let i = 0; i < 420; i++) {
    const rx = rand();
    const ry = rand();
    const d = Math.max(0.7, rand() * 1.6 * s);
    const band = 0.65 + 0.122 * Math.sin(7 * rx);
    const near = rand() > 0.42 ? band + (ry - 0.5) * 0.097 : ry;
    ctx.fillStyle = `rgba(255,220,134,${0.07 + rand() * 0.64})`;
    ctx.beginPath();
    ctx.arc(w * rx, h * near, d / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Water shimmer lines
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    for (let x = 0; x <= 140; x++) {
      const t = x / 140;
      const y = 0.665 + 0.122 * Math.sin(7 * t) + 0.004 * i + 0.012 * Math.sin(t * 28 + i * 0.58);
      if (x === 0) ctx.moveTo(t * w, y * h);
      else ctx.lineTo(t * w, y * h);
    }
    ctx.strokeStyle = i === 0 ? "rgba(255,205,119,0.21)" : "rgba(255,205,119,0.08)";
    ctx.lineWidth = Math.max(0.6, 0.7 * s);
    ctx.stroke();
  }
}

export function drawJourneyRoute(ctx, from, to, s, lit) {
  const dx = to.x - from.x;
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.bezierCurveTo(from.x + dx * 0.54, from.y, to.x - dx * 0.54, to.y, to.x, to.y);
  if (lit) {
    ctx.strokeStyle = "rgba(99,53,20,0.7)";
    ctx.lineWidth = Math.max(2.5, 3 * s);
    ctx.stroke();
    ctx.shadowColor = "rgba(255,185,88,0.97)";
    ctx.shadowBlur = 6 * s;
  }
  ctx.strokeStyle = lit ? "#ffde94" : "rgba(8,29,28,0.82)";
  ctx.lineWidth = Math.max(1, (lit ? 1.8 : 1.3) * s);
  ctx.stroke();
  ctx.restore();
}

export function drawJourneyBead(ctx, x, y, d, on) {
  drawOval(ctx, x, y, d, d, on ? "#7c3721" : "#152e25");
  drawOval(ctx, x, y, d, d, on ? COLORS.journeyMetal : "rgba(125,151,121,0.75)", Math.max(0.9, d * 0.084));
  if (on) drawOval(ctx, x, y, d * 0.51, d * 0.51, COLORS.gold);
}

export function drawJourneyFrame(ctx, assets, x, y, w, h, scale, lit, img) {
  ctx.save();
  pathJourneyWindow(ctx, x, y, w, h, 27 * scale);
  ctx.save();
  ctx.shadowOffsetY = 3;
  ctx.shadowBlur = (lit ? 17 : 7) * scale;
  ctx.shadowColor = lit ? "rgba(255,196,97,0.91)" : "rgba(16,10,4,0.88)";
  ctx.fillStyle = lit ? "#923d1d" : "#351f13";
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = lit ? "#ffedab" : COLORS.journeyMetal;
  ctx.lineWidth = Math.max(1, 1.6 * scale);
  ctx.stroke();

  const inset = 5.3 * scale;
  const cx = x + inset, cy = y + inset, cw = w - inset * 2, ch = h - inset * 2;
  ctx.save();
  pathJourneyWindow(ctx, cx, cy, cw, ch, 23 * scale);
  ctx.clip();
  if (img && img.complete && img.naturalWidth) {
    drawPicture(ctx, img, cx, cy, cw, ch, true);
  } else {
    ctx.fillStyle = COLORS.journeyInk;
    ctx.fillRect(cx, cy, cw, ch);
    drawVoyage(ctx, assets, "book", x + w / 2, y + h / 2, h * 0.55, false);
  }
  ctx.restore();

  pathJourneyWindow(ctx, cx, cy, cw, ch, 23 * scale);
  ctx.strokeStyle = "rgba(255,237,188,0.88)";
  ctx.lineWidth = 0.85 * scale;
  ctx.stroke();

  for (const sx of [x, x + w]) {
    const sign = sx === x ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(sx - sign * scale * 7, y + scale * 9);
    ctx.bezierCurveTo(
      sx + 12 * scale * sign,
      y + h / 2 - 19 * scale,
      sx + 12 * scale * sign,
      y + h / 2 + 19 * scale,
      sx - sign * scale * 7,
      y + h - scale * 9
    );
    ctx.strokeStyle = COLORS.journeyMetal;
    ctx.lineWidth = scale;
    ctx.stroke();
    drawJourneyBead(ctx, sx, y + h / 2, 9 * scale, true);
  }
  ctx.restore();
}

export function drawCaption(ctx, text, boxW, boxH, controlsVisible, scale = 1, widthRatio = 0.8, customCenter = null) {
  if (!text) return;
  let size = Math.max(19, boxH * 0.0495) * scale;
  const maxW = boxW * widthRatio;
  const clean = text.replace(/\r/g, "");
  const parts = clean.split("\n").filter(Boolean);
  const joined = parts.join("");
  let rows = parts;

  const measure = (line, sz) => {
    ctx.font = kaiFont(sz);
    return measureTracked(ctx, line, sz * 0.028);
  };

  if (rows.length > 2 || Math.max(...rows.map((r) => measure(r, size))) > maxW) {
    const chars = [...joined];
    let best = null;
    const noStart = new Set([..."，。、；：！？」』）”’…"]);
    const noEnd = new Set([..."「『（“‘"]);
    const pauseSet = new Set([..."，。、；：！？…"]);
    if (chars.length > 1) {
      for (let i = 1; i < chars.length; i++) {
        if (noStart.has(chars[i]) || noEnd.has(chars[i - 1])) continue;
        const a = chars.slice(0, i).join("");
        const b = chars.slice(i).join("");
        const wa = measure(a, size);
        const wb = measure(b, size);
        const bonus = pauseSet.has(chars[i - 1]) ? 4 * size : 0;
        const score = Math.abs(wa - wb) - bonus + Math.max(0, Math.max(wa, wb) - maxW) * 8;
        if (!best || score < best.score) best = { score, rows: [a, b] };
      }
    }
    rows = best ? best.rows : [joined];
  }

  while (Math.max(...rows.map((r) => measure(r, size))) > maxW && size > 12) {
    size -= 0.5;
  }

  const step = Math.ceil(size * 1.17);
  const reserved = Math.max(44, boxH * 0.067) + Math.max(2, boxH * 0.004) + Math.max(44, boxH * 0.064);
  const lower = controlsVisible ? Math.min(boxH * 0.85, boxH - reserved - 4) : boxH * 0.967;
  const totalH = rows.length * step;
  const startY = customCenter ? customCenter.y - totalH / 2 : lower - totalH;
  const centerX = customCenter ? customCenter.x : boxW / 2;
  const kern = size * 0.028;

  ctx.save();
  ctx.font = kaiFont(size);
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  rows.forEach((line, i) => {
    const lw = measureTracked(ctx, line, kern);
    const lx = centerX - lw / 2;
    const ly = startY + i * step + step / 2;

    // Pass 1: shadow + dark stroke
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.96)";
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = size * 0.053;
    ctx.shadowBlur = Math.max(1.5, size * 0.108);
    ctx.strokeStyle = "rgba(12,12,12,0.94)";
    ctx.lineWidth = Math.max(2.6, size * 0.11);
    let cx = lx;
    for (const ch of [...line]) {
      ctx.strokeText(ch, cx, ly);
      cx += ctx.measureText(ch).width + kern;
    }
    ctx.restore();

    // Pass 2: crisp white core
    ctx.fillStyle = "#ffffff";
    cx = lx;
    for (const ch of [...line]) {
      ctx.fillText(ch, cx, ly);
      cx += ctx.measureText(ch).width + kern;
    }
  });
  ctx.restore();
}

export const PROLOGUE_PAGES = [
  ["改编自清代小说家李汝珍《镜花缘》。"],
  ["女皇醉笔一挥，竟逼得百花在大雪里一夜齐开！", "十二位花仙流落海外，你敢扬帆去寻吗？"],
  ["这桩漂洋过海「探花」的奇事，", "还得从唐敖得赐探花那天说起。"],
];

export function drawPrologueFrame(ctx, assets, w, h, elapsed, review, reduced) {
  const revealStart = 334 / 24;
  const endTime = 15.0;
  const t = reduced ? 1.8 : elapsed;
  const a = reduced ? 1 : smoothstep(elapsed / 0.65);
  const s = w / 1280;
  const revealing = !reduced && elapsed > revealStart;

  ctx.save();
  ctx.fillStyle = "#060f0d";
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.scale(s, s);
  ctx.globalAlpha = a;

  const silk = assets.getPlate("travel-silk");
  if (silk) drawPicture(ctx, silk, 0, 0, 1280, 720, true);
  blendRect(ctx, 0, 0, 1280, 720, "rgba(9,30,24,0.06)", "rgba(5,22,21,0.58)", true);
  blendRect(ctx, 0, 575, 1280, 145, "rgba(1,7,6,0)", "rgba(3,19,15,0.45)");

  const center = 764;
  // Shimmering water reflections
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < 75; i++) {
    const wy = 526 + 2.64 * i;
    const wx = 117 + 0.26 * i + Math.sin(i * 2.7 + t * 0.89) * (27 + 1.66 * i);
    const flash = Math.pow(Math.max(0, Math.sin(t * 1.6 + i * 1.79)), 3);
    const ww = (3 + 12 * flash) * (1 + i * 0.014);
    ctx.lineWidth = 0.6 + 0.023 * i;
    ctx.strokeStyle = `rgba(255,206,115,${0.23 * flash})`;
    ctx.beginPath();
    ctx.moveTo(wx - ww, wy);
    ctx.lineTo(wx + ww, wy + Math.sin(i) * 0.96);
    ctx.stroke();
  }
  ctx.restore();

  // Floating petals
  if (!reduced) {
    for (let i = 0; i < 9; i++) {
      const age = (t * 0.112 + i * 0.373) % 1;
      const py = 46 + age * 490 + i * 6 + 6 * Math.sin(13 * age + i);
      const px = 52 + i * 25 + age * 161 + 27 * Math.sin(i * 4 + age * 10);
      const angle = 2.9 * i + age * 10 + 0.46 * Math.sin(15 * age);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.globalAlpha = a * 0.86 * Math.sin(age * Math.PI);
      ctx.scale(0.72 + i * 0.058, 0.15 + Math.abs(Math.cos(10 * age + i)) * 0.7);
      ctx.beginPath();
      ctx.moveTo(-6.5, 0);
      ctx.bezierCurveTo(1, -6.8, 7, -2, 5, 0);
      ctx.bezierCurveTo(4.5, 3.5, 0, 5.4, -6.5, 0);
      const pg = ctx.createLinearGradient(-6, -5, 6, 5);
      pg.addColorStop(0, "#e98653");
      pg.addColorStop(1, "#ffddad");
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.restore();
    }
  }

  // Golden dust
  let seed = 891;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 88; i++) {
    const ox = rand() * 1280;
    const oy = rand() * 720;
    const p = rand();
    const ang = t * 0.41 * (0.65 + p);
    const dx = ox + Math.sin(ang + p * 5.1) * 12;
    const dy = oy - ang * 5;
    if (dx > 385 && dy > 226 && dy < 500) continue;
    const d = 0.65 + p * 1.85;
    const f = 0.11 + 0.32 * Math.pow(Math.abs(Math.sin(ang + oy)), 6);
    drawOval(ctx, dx, dy, d, d, `rgba(255,228,169,${f})`);
  }

  // Double rotating halo
  const rate = t * 0.041;
  for (let i = 0; i <= 1; i++) {
    const rad = i === 0 ? 262 : 268;
    const begin = i === 0 ? 0.48 + rate : 2.79 - rate;
    for (let n = 0; n < 48; n++) {
      const f = n / 48;
      const start = begin + f * 4.45;
      const al = Math.pow(Math.sin(f * Math.PI), 2) * (i === 0 ? 0.21 : 0.13);
      ctx.strokeStyle = `rgba(222,167,96,${al})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(center, 353, rad, start, start + 4.48 / 48);
      ctx.stroke();
    }
    const th = begin + 1.61;
    drawSpark(ctx, center + Math.cos(th) * rad, 353 + Math.sin(th) * rad, 3.8, "rgba(255,228,169,0.54)");
  }

  const drawHairStroke = (cx, cy, sw, op) => {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * 16, cy);
      ctx.bezierCurveTo(cx + dir * sw * 0.44, cy - 3, cx + dir * sw * 0.68, cy + 4, cx + sw * dir, cy - 4);
      ctx.strokeStyle = `rgba(222,167,96,${op})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      drawSpark(ctx, cx + dir * 23, cy - 0.4, 3, `rgba(255,228,169,${op})`);
    }
  };

  const scene = elapsed < 4 ? 0 : elapsed < 10.5 ? 1 : 2;
  const start = [0, 4.0, 10.5][scene];
  const stop = [4.0, 10.5, 14.4][scene];
  const fadeOut = reduced ? 1 : smoothstep((stop - elapsed) / 0.58);
  const stampAlpha = reduced ? 1 : smoothstep((elapsed - 0.38) / 0.96) * (1 - smoothstep((elapsed - 13.8) / 0.66));

  ctx.save();
  ctx.globalAlpha = a * stampAlpha;
  drawHairStroke(center, 219, 83, 0.78);
  drawVoyage(ctx, assets, "flower", center, 219, 23, false);
  drawHairStroke(center, 486, 53, 0.5);
  drawSpark(ctx, center, 486, 6, "#ffe4a9");
  ctx.restore();

  const copy = PROLOGUE_PAGES[scene];
  copy.forEach((txt, i) => {
    const top = scene === 0 ? 348 : scene === 1 ? 312 : 304;
    const v = reduced ? 1 : smoothstep((elapsed - start - 0.14 - 0.46 * i) / 0.75);
    const focus = scene > 0 && i === 1;
    const fs = scene === 0 ? 35 : scene === 1 ? (focus ? 35 : 32) : focus ? 40 : 32;
    const ty = top + i * (scene === 2 ? 95 : 81) + (1 - v) * 7;
    const alpha = v * fadeOut;
    if (alpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = a * alpha;
      drawTextLine(ctx, txt, center - 460, ty - 38, 920, 76, fs, focus ? "#ffe4a9" : "#fff0ce", "center", scene === 1 ? 2.2 : 3.1, true);
      ctx.restore();
    }
  });
  ctx.restore();

  // Radial feathered aperture reveal into the live river shot
  if (revealing) {
    const progress = smoothstep((elapsed - revealStart) / (endTime - revealStart));
    if (review) {
      ctx.fillStyle = `rgba(3,16,14,${progress})`;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.globalAlpha = Math.min(1, progress * 1.6);
      const ox = 175 * s;
      const oy = 555 * s;
      const r0 = Math.max(0, (1820 * progress - 510) * s);
      const r1 = Math.max(r0 + 1, (1820 * progress + 108) * s);
      const grad = ctx.createRadialGradient(ox, oy, r0, ox, oy, r1);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.47, "rgba(255,255,255,0.64)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }
  ctx.restore();
}
