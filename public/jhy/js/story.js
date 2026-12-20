/**
 * Exact port of Order.swift, Flow.swift, SceneClock.swift, Subtitles.swift, and Film.swift.
 */
import { clonePosition, defaultPosition } from "./store.js";

export const KEPT_ENTRIES = new Set(["tang", "city", "exam", "card", "essay", "coins", "letter", "secret"]);
export const FPS = 24;

export function frameOf(t) {
  return Math.floor(t * FPS + 1e-7);
}

export function secondsOf(f) {
  return f / FPS;
}

export function displayTime(seconds) {
  const v = Math.floor(Math.max(0, seconds));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
}

export function screenCaption(text) {
  const stripSet = new Set([..."，。、；：！？…—–︰﹑﹐﹔﹗﹖,.!?:;-~～·‥﹏ \t\r\n"]);
  const closeSet = new Set([..."」』”’》〉】）〕］)]}>\"'"]);
  let chars = [...text];
  const strip = () => {
    while (chars.length && stripSet.has(chars[chars.length - 1])) chars.pop();
  };
  strip();
  const suffix = [];
  while (chars.length && closeSet.has(chars[chars.length - 1])) {
    suffix.unshift(chars.pop());
    strip();
  }
  return chars.join("") + suffix.join("");
}

export function consumed(pos, actionKey) {
  return pos.clicked.includes(actionKey) || pos.skipped.includes(actionKey);
}

export function entryKey(e) {
  return e.revision ? `${e.id}.${e.revision}` : e.id;
}

export class Timeline {
  constructor(story, savedPos) {
    this.story = story;
    this.saved = clonePosition(savedPos);
    this.spans = [];
    this.stages = [];
    this.gates = [];
    this.events = {};
    this.total = 0;
    this.pending = null;

    this._build();
    const off = this.offset(this.saved.node, frameOf(this.saved.t));
    this.cursor = off !== null ? off : this.last;
  }

  get resolved() {
    return this.pending === null;
  }

  get last() {
    return this.resolved ? this.total - 1 : this.gates[this.gates.length - 1];
  }

  _append(id, a = 0, b = null) {
    const limit = b !== null ? b : this.story.media[id].frames;
    const span = {
      asset: id,
      first: a,
      limit,
      offset: this.total,
      id: `${id}@${a}`,
      end: this.total + limit - a,
    };
    this.spans.push(span);
    this.total = span.end;
  }

  _ask(index) {
    const q = this.story.questions[index];
    const stop = this.total - (q.loop === null || q.loop === undefined ? 1 : 0);
    this.events[q.id] = stop;
    this.gates.push(stop);
    const ans = this.saved.answers[index];
    if (ans === undefined) {
      this.pending = q;
      return null;
    }
    const opt = q.options.find((o) => o.id === ans);
    if (!opt) {
      this.pending = q;
      return null;
    }
    return opt;
  }

  _build() {
    const q = this.story.questions;
    this.stages.push(this.total);
    this._append("main", 0, q[0].hold + 1);
    const tip = this._ask(0);
    if (!tip) return;
    if (tip.node) this._append(tip.node);

    this.stages.push(this.total);
    this._append("main", tip.resume, q[1].hold + 1);
    const host = this._ask(1);
    if (!host) return;
    if (host.node) this._append(host.node);
    else this._append("main", q[1].hold + 1, host.resume);

    this.stages.push(this.total);
    for (const h of this.story.actions) {
      if (h.node === "main") this.events[h.key] = this.total + h.hold - host.resume;
    }
    this._append("main", host.resume, q[2].hold);
    const reply = this._ask(2);
    if (!reply) return;
    this._append(reply.node);

    this.stages.push(this.total);
    this._append("interlude", 0, q[3].hold);
    const response = this._ask(3);
    if (!response) return;
    this._append(response.node);

    this.stages.push(this.total);
    for (const h of this.story.actions) {
      if (h.node === "outro") this.events[h.key] = this.total + h.hold;
    }
    this._append("outro");
  }

  offset(node, frame) {
    if (this.pending && this.pending.node === node && frame === this.pending.hold) {
      return this.last;
    }
    const s = this.spans.find((sp) => sp.asset === node && frame >= sp.first && frame < sp.limit);
    if (!s) return null;
    return s.offset + frame - s.first;
  }

  locate(x) {
    const v = Math.min(this.last, Math.max(0, x));
    const s = this.spans.find((sp) => sp.offset <= v && v < sp.end) || this.spans[this.spans.length - 1];
    const frame = s.first + v - s.offset;
    return { item: s, frame, global: s.offset + frame - s.first };
  }

  filename(loc) {
    return this.story.media[loc.item.asset].path;
  }

  positionAt(frame, scrub = true) {
    const loc = this.locate(frame);
    const p = clonePosition(this.saved);
    p.node = loc.item.asset;
    p.t = secondsOf(loc.frame);
    p.done = false;
    p.segmentID = loc.item.id;
    p.localFrame = loc.frame;
    if (scrub) {
      for (const h of this.story.actions) {
        const ev = this.events[h.key];
        if (ev !== undefined && ev < loc.global && !p.clicked.includes(h.key)) {
          if (!p.skipped.includes(h.key)) p.skipped.push(h.key);
        }
      }
    }
    return p;
  }

  reached(i) {
    return i < this.gates.length && this.cursor >= this.gates[i];
  }

  chosen(i) {
    if (!this.reached(i)) return null;
    if (i >= this.saved.answers.length) return null;
    const q = this.story.questions[i];
    const minC = this.gates[i] + (q.loop === null || q.loop === undefined ? 1 : 0);
    if (this.cursor < minC) return null;
    return q.options.find((o) => o.id === this.saved.answers[i]) || null;
  }

  get visibleFlags() {
    const state = {};
    for (let i = 0; i < this.gates.length; i++) {
      const c = this.chosen(i);
      if (c && c.flags) Object.assign(state, c.flags);
    }
    return state;
  }

  get currentGate() {
    return this.cursor === this.last ? this.pending : null;
  }

  get action() {
    return this.story.actions.find((h) => this.events[h.key] === this.cursor && !consumed(this.saved, h.key)) || null;
  }

  nextBoundary() {
    const cg = this.currentGate;
    if (cg && cg.loop !== null && cg.loop !== undefined) {
      return this.story.media[cg.node].frames;
    }
    const s = this.locate(this.cursor).item;
    let bound = s.limit;
    for (const h of this.story.actions) {
      if (h.node === s.asset && !consumed(this.saved, h.key)) {
        const at = this.events[h.key];
        if (at !== undefined && at >= this.cursor && h.hold < bound) {
          bound = h.hold;
        }
      }
    }
    const lastSpan = this.spans[this.spans.length - 1];
    if (!cg && this.pending && this.pending.node === s.asset && lastSpan.offset === s.offset) {
      bound = Math.min(bound, this.pending.hold);
    }
    return bound;
  }

  pick(i) {
    const q = this.currentGate;
    if (!q || i < 0 || i >= q.options.length) return null;
    const p = clonePosition(this.saved);
    p.answers.push(q.options[i].id);
    p.paused = false;
    const nextCursor = this.cursor + (q.loop === null || q.loop === undefined ? 1 : 0);
    return new Timeline(this.story, p).positionAt(nextCursor, false);
  }

  click(key) {
    const a = this.action;
    if (!a || a.key !== key) return null;
    const p = clonePosition(this.saved);
    if (!p.clicked.includes(key)) p.clicked.push(key);
    p.paused = false;
    p.t = secondsOf(a.resume);
    p.localFrame = a.resume;
    return p;
  }

  rewound(target) {
    const value = Math.max(0, Math.min(this.cursor, target));
    let p = clonePosition(this.saved);
    const keepAnswers = this.gates.filter((g) => g < value).length;
    p.answers = p.answers.slice(0, keepAnswers);
    const before = new Set(Object.entries(this.events).filter(([, v]) => v < value).map(([k]) => k));
    p.clicked = p.clicked.filter((k) => before.has(k));
    p.skipped = p.skipped.filter((k) => before.has(k));
    p.paused = false;
    p.done = false;
    p = new Timeline(this.story, p).positionAt(value, false);
    this.story.restrictKnowledge(p);
    return p;
  }
}

export class SmallScene {
  constructor(index, first, limit, last, marks) {
    this.index = index;
    this.first = first;
    this.limit = limit;
    this.last = last;
    this.marks = marks;
  }

  get count() {
    return this.limit - this.first;
  }

  seek(fraction) {
    return Math.min(this.last, Math.max(this.first, this.first + Math.round(this.count * fraction)));
  }

  progress(frame) {
    if (frame >= this.last) return 1;
    return Math.max(0, Math.min(1, (frame - this.first) / Math.max(1, this.count)));
  }

  label(frame) {
    const elapsed = frame >= this.last ? this.count : Math.min(this.count, Math.max(0, frame - this.first));
    return `${displayTime(elapsed / FPS)} / ${displayTime(this.count / FPS)}`;
  }
}

export class SceneClock {
  constructor(pathOrPoint, reviewNow = 0, reviewDone = false) {
    if (pathOrPoint instanceof Timeline) {
      const path = pathOrPoint;
      this.cursor = path.cursor;
      this.review = null;
      const bounds = [0];
      const insert = (node, f) => {
        const at = path.offset(node, f);
        if (at !== null && at > bounds[bounds.length - 1] && at <= path.last) bounds.push(at);
      };
      const answered = (i) => {
        if (i >= path.saved.answers.length || i >= path.gates.length) return;
        const q = path.story.questions[i];
        const at = path.gates[i] + (q.loop === null || q.loop === undefined ? 1 : 0);
        if (at > bounds[bounds.length - 1] && at <= path.last) bounds.push(at);
      };
      insert("main", path.story.parts.thanks.first);
      answered(0);
      answered(1);
      insert("main", path.story.parts.entrance.first);
      insert("main", path.story.parts.offer.first);
      answered(2);
      insert("interlude", 0);
      insert("interlude", path.story.parts.zhou.first);
      insert("interlude", path.story.parts.challenge.first);
      answered(3);
      insert("outro", 0);

      const pathEnd = path.pending && (path.pending.loop === null || path.pending.loop === undefined)
        ? path.last + 1
        : path.last;
      const ticks = new Set();
      for (const [id, x] of Object.entries(path.events)) {
        const qi = path.story.questions.findIndex((q) => q.id === id);
        if (qi >= 0 && path.story.questions[qi].loop !== null && path.story.questions[qi].loop !== undefined && qi < path.saved.answers.length) {
          ticks.add(x - 1);
        } else {
          ticks.add(x);
        }
      }
      this.groups = bounds.map((start, i) => {
        const isFinal = i === bounds.length - 1;
        const end = isFinal ? pathEnd : bounds[i + 1];
        const last = isFinal ? path.last : end - 1;
        const marks = [...ticks].filter((tk) => tk >= start && tk <= last).sort((a, b) => a - b);
        return new SmallScene(i, start, end, last, marks);
      });
    } else {
      const point = pathOrPoint;
      const a = Math.round(point.start * FPS);
      const b = Math.max(a + 1, Math.round(point.end * FPS));
      this.review = { asset: point.node, first: a, limit: b, offset: 0, id: `${point.node}@${a}`, end: b - a };
      this.cursor = reviewDone ? b - a - 1 : Math.max(0, Math.min(b - a - 1, Math.floor(reviewNow * FPS + 0.0004) - a));
      this.groups = [new SmallScene(0, 0, b - a, b - a - 1, [])];
    }
  }

  get current() {
    return this.at(this.cursor);
  }

  at(globalFrame) {
    let found = this.groups[0];
    for (const g of this.groups) {
      if (g.first <= globalFrame) found = g;
    }
    return found;
  }

  neighbor(delta) {
    const n = this.current.index + delta;
    return n >= 0 && n < this.groups.length ? this.groups[n] : null;
  }
}

export class StoryEngine {
  constructor(storyJson, wordsJson, subsJson, chaptersJson, platesJson) {
    this.raw = storyJson;
    this.words = wordsJson || {};
    this.chapters = chaptersJson || [];
    this.plates = platesJson || {};
    this.edition = storyJson.edition;
    this.revision = storyJson.revision;
    this.timing = storyJson.timing;
    this.media = {};
    for (const [k, v] of Object.entries(storyJson.media)) {
      this.media[k] = {
        ...v,
        seconds: v.frames / FPS,
        length: v.at !== undefined && v.at !== null ? v.at : v.frames / FPS,
        fileName: v.path.split("/").pop(),
      };
    }
    this.questions = storyJson.questions.map((q) => ({
      ...q,
      labels: q.options.map((o) => o.label),
    }));
    this.actions = storyJson.actions.map((a) => ({
      ...a,
      t: a.hold / FPS,
    }));
    this.entries = storyJson.entries.filter((e) => KEPT_ENTRIES.has(e.id));
    this.parts = storyJson.parts;
    this.notices = storyJson.notices;

    // Prepare captions with Mac 109 screenCaption + punctuation edit
    this.subtitles = {};
    if (subsJson && subsJson.clips) {
      for (const [fname, rows] of Object.entries(subsJson.clips)) {
        this.subtitles[fname] = rows.map((r) => {
          const line = r.text === "十一年。青衫磨破了七件，" ? "十一年，青衫磨破了七件，" : r.text;
          return { startFrame: r.startFrame, endFrame: r.endFrame, text: screenCaption(line) };
        });
      }
    }
  }

  text(key, fallback = "") {
    const v = this.words[key];
    return v !== undefined && v !== "" ? v : fallback;
  }

  formatted(key, fallback, token, value) {
    return this.text(key, fallback).replace(`{${token}}`, value);
  }

  cue(fileName, frame) {
    const rows = this.subtitles[fileName];
    if (!rows || frame < 0) return null;
    let lo = 0;
    let hi = rows.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (rows[m].startFrame <= frame) lo = m + 1;
      else hi = m;
    }
    if (lo === 0 || frame >= rows[lo - 1].endFrame) return null;
    return rows[lo - 1];
  }

  stamp(pos) {
    const p = clonePosition(pos);
    p.edition = 95;
    p.revision = this.revision;
    const tl = new Timeline(this, p);
    const loc = tl.locate(tl.cursor);
    p.segmentID = loc.item.id;
    p.localFrame = p.done ? this.media[p.node].frames : frameOf(p.t);
    return p;
  }

  clean(raw) {
    if (!raw || typeof raw !== "object") return null;
    const p = clonePosition(raw);
    p.clicked = p.clicked.filter((k) => k !== "bow");
    p.skipped = p.skipped.filter((k) => k !== "bow");
    const clip = this.media[p.node];
    if (p.edition !== 95) return null;
    if (p.revision && p.revision !== this.revision) return null;
    if (!clip || !Number.isFinite(p.t) || p.t < 0 || p.t > clip.seconds + 0.001) return null;
    if (p.answers.length > 4) return null;
    if (p.clicked.some((k) => p.skipped.includes(k))) return null;

    p.read = p.read.filter((k) => KEPT_ENTRIES.has(k.split(".")[0]));
    p.encountered = p.encountered.filter(
      (k) => KEPT_ENTRIES.has(k.split(".")[0]) || k === "inn-banner" || k === "letterB"
    );
    p.revision = this.revision;
    for (let i = 0; i < p.answers.length; i++) {
      if (!this.questions[i].options.some((o) => o.id === p.answers[i])) return null;
    }

    const path = new Timeline(this, p);
    const allowed = new Set(this.actions.map((a) => a.key).filter((k) => path.events[k] !== undefined));
    for (const k of [...p.clicked, ...p.skipped]) {
      if (!allowed.has(k)) return null;
    }

    if (p.done) {
      const allDone =
        p.node === "outro" &&
        path.resolved &&
        Math.abs(p.t - clip.seconds) < 0.05 &&
        this.actions.every((a) => consumed(p, a.key));
      return allDone ? this.stamp(p) : null;
    }

    if (path.pending && path.pending.loop !== null && path.pending.loop !== undefined && path.pending.node === p.node && frameOf(p.t) >= path.pending.hold) {
      p.t = secondsOf(path.pending.hold);
    }
    if (path.offset(p.node, frameOf(p.t)) === null) return null;
    p.segmentID = path.locate(path.cursor).item.id;
    p.localFrame = frameOf(p.t);

    const missed = this.actions.find((h) => {
      const ev = path.events[h.key];
      return ev !== undefined && ev < path.cursor && !consumed(p, h.key);
    });
    if (missed) {
      return this.stamp(path.positionAt(path.events[missed.key], false));
    }
    this.restrictKnowledge(p);
    return this.stamp(p);
  }

  restrictKnowledge(p) {
    const t = new Timeline(this, p);
    const keep = new Set(this.visible(p).map((e) => entryKey(e)));
    if (keep.has("card.full")) keep.add("card");
    if (keep.has("letter") && t.chosen(2)?.id === "reply-b" && p.encountered.includes("letterB")) {
      keep.add("letterB");
    }
    const innOff = t.offset("main", this.notices["inn-banner"].show);
    if (innOff !== null && t.cursor >= innOff) keep.add("inn-banner");
    p.encountered = p.encountered.filter((k) => keep.has(k));
    p.read = p.read.filter((k) => p.encountered.includes(k));
  }

  records(p) {
    const path = new Timeline(this, p);
    return this.entries.map((raw) => {
      const e = { ...raw, revision: null };
      if (e.id === "letter" && path.chosen(2)?.id === "reply-b" && (p.node === "reply-b" || p.encountered.includes("letterB"))) {
        e.node = "reply-b";
        e.t = secondsOf(this.notices.letterB.show);
        e.art = "letterb";
      }
      if (e.fullFrame !== null && e.fullFrame !== undefined && e.early) {
        const fullOff = path.offset(e.node, e.fullFrame);
        if (fullOff !== null && path.cursor >= fullOff) {
          e.revision = "full";
          e.art = `${e.id}full`;
        } else {
          e.body = e.early;
          if (e.id === "card" && path.cursor >= this.timing.cardHint) {
            e.art = "cardwide";
          }
        }
      }
      return e;
    });
  }

  visible(p) {
    const path = new Timeline(this, p);
    return this.records(p).filter((e) => {
      const frame = Math.ceil(e.t * FPS - 1e-7);
      const off = path.offset(e.node, frame);
      const reached = off !== null && off <= path.cursor;
      return reached && p.encountered.includes(entryKey(e));
    });
  }

  recordPlayed(p, old, includeStart = false) {
    let last = null;
    for (const e of this.records(p)) {
      if (e.node !== p.node) continue;
      const onset = e.revision === "full" ? secondsOf(e.fullFrame) : e.t;
      if (p.t >= onset && (old < onset || (includeStart && p.t - onset < 4.3))) {
        if (e.id === "letter" && p.node === "reply-b" && !p.encountered.includes("letterB")) {
          p.encountered.push("letterB");
        }
        const k = entryKey(e);
        const fresh = !p.encountered.includes(k);
        if (fresh) p.encountered.push(k);
        if ((fresh || includeStart) && !p.read.includes(k) && !p.read.includes(e.id)) {
          last = e;
        }
      }
    }
    return last;
  }

  rows(p, tab, pins) {
    const pinSet = new Set(pins);
    return this.visible(p).filter((e) => (tab === "star" ? pinSet.has(e.id) : e.type === tab));
  }

  routeForks(p) {
    const path = new Timeline(this, p);
    return this.questions.map((q, i) => {
      const opt = path.chosen(i);
      return {
        choices: q.options.length,
        lane: opt ? q.options.findIndex((o) => o.id === opt.id) : null,
        title: path.reached(i) ? q.history : null,
        branchTitle: opt ? opt.label : null,
      };
    });
  }

  rewind(p, node, t) {
    const path = new Timeline(this, p);
    const f = frameOf(t);
    const gateIdx = this.questions.findIndex((q) => q.node === node && q.hold === f);
    const edge = gateIdx >= 0 && gateIdx < path.gates.length ? path.gates[gateIdx] : null;
    const x = edge !== null ? edge : path.offset(node, f);
    if (x === null || x > path.cursor) return null;
    let rewound = path.rewound(x);

    if (gateIdx < 0) {
      const gi = path.gates.indexOf(x);
      if (gi >= 0 && gi < p.answers.length) {
        const optIdx = this.questions[gi].options.findIndex((o) => o.id === p.answers[gi] && o.node === node);
        if (optIdx >= 0) {
          rewound = new Timeline(this, rewound).pick(optIdx);
        }
      }
      const avail = new Set(Object.keys(new Timeline(this, rewound).events));
      for (const h of this.actions) {
        if (avail.has(h.key) && !(h.node === node && h.hold === f)) {
          if (p.clicked.includes(h.key) && !rewound.clicked.includes(h.key)) rewound.clicked.push(h.key);
          if (p.skipped.includes(h.key) && !rewound.skipped.includes(h.key)) rewound.skipped.push(h.key);
        }
      }
    }
    return rewound;
  }

  history(p) {
    const path = new Timeline(this, p);
    const points = [];
    const at = (n, a, b, label, art = "", verbKey = "path.redo", review = null) => {
      const x = path.offset(n, a);
      if (x === null || x > path.cursor) return;
      const end = Math.min(b, a + path.cursor - x);
      points.push([
        x,
        {
          node: n,
          title: label,
          art,
          verb: this.text(verbKey, verbKey === "path.repeat" ? "再试" : "重走"),
          t: secondsOf(a),
          start: secondsOf(review !== null ? review : a),
          end: secondsOf(end),
        },
      ]);
    };

    const gate = this.parts.thanks;
    const court = this.parts.entrance;
    const offer = this.parts.offer;
    const zhou = this.parts.zhou;
    const cui = this.parts.challenge;
    const cup = this.actions.find((a) => a.key === "cup");
    const scroll = this.actions.find((a) => a.key === "scroll");

    at("main", 0, gate.first, this.text("path.city", "洛水初晴"), path.cursor >= this.notices.city.known ? "city" : "");
    at("main", gate.first, this.questions[0].hold, this.text("path.gate", "彩门贺喜"), path.cursor >= this.notices.tang.known ? "tang" : "");

    this.questions.forEach((q, i) => {
      if (!path.reached(i)) return;
      const x = path.gates[i];
      points.push([
        x,
        {
          node: q.node,
          title: q.history,
          art: "",
          verb: this.text("path.change", "改选"),
          t: secondsOf(q.hold),
          start: secondsOf(q.review),
          end: secondsOf(q.hold),
        },
      ]);
      const o = path.chosen(i);
      if (o) {
        if (o.node) {
          const thumb = path.cursor >= x + 2 ? `scene-${o.node}` : "";
          at(o.node, 0, this.media[o.node].frames, o.label, thumb);
        } else {
          at("main", q.hold + 1, o.resume, o.label, "inn");
        }
      }
    });

    const essayOff = path.offset("main", this.notices.essay.known);
    at("main", court.first, cup.hold, this.text("inn.court", "齐贺接杯"), essayOff !== null && path.cursor >= essayOff ? "zhou" : "");
    for (const a of this.actions) {
      at(a.node, a.hold, a.reviewEnd, a.label, a.art, "path.repeat");
    }
    const stewardOff = path.offset("main", this.timing.stewardPicture);
    at("main", offer.first, offer.limit, this.text("path.card", "管事递帖"), stewardOff !== null && path.cursor >= stewardOff ? "door" : "", "path.redo", offer.first);
    at("interlude", 0, zhou.first, this.text("path.rail", "白石栏边"), "scene-interlude");
    at("interlude", zhou.first, cui.first, this.text("path.zhou", "周兄劝酒"), "scene-zhou");
    at("interlude", cui.first, cui.limit, this.text("path.cui", "廊下问话"), "scene-cui");
    at("outro", 0, scroll.hold, this.text("path.rain", "初雨"), "scene-outro");

    return points.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }

  plateKey(entry) {
    if (entry.id === "card") return entryKey(entry) === "card.full" ? "card" : "card-early";
    if (entry.id === "letter" && entry.node === "interlude") return "rail";
    return entry.id;
  }
}
