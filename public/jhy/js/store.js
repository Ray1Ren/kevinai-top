/**
 * Persistence layer (localStorage) matching Mac 109 Storage & PlayerPreferences.
 */
export const SPEED_RATES = [1, 1.25, 1.5, 2];
export const CAPTION_SCALES = [0.84, 1.0, 1.19];

const DB_KEY = "jhy_ch01_db_v109";
const OPT_KEY = "jhy_ch01_opts_v109";

export function defaultPosition() {
  return {
    edition: 95,
    segmentID: "main@0",
    sceneID: null,
    sceneFrame: null,
    localFrame: 0,
    revision: "",
    node: "main",
    t: 0,
    answers: [],
    clicked: [],
    skipped: [],
    encountered: [],
    read: [],
    paused: false,
    done: false,
    migrated: false,
  };
}

export function clonePosition(p) {
  return {
    edition: p.edition ?? 95,
    segmentID: p.segmentID ?? "main@0",
    sceneID: p.sceneID ?? null,
    sceneFrame: p.sceneFrame ?? null,
    localFrame: p.localFrame ?? 0,
    revision: p.revision ?? "",
    node: p.node ?? "main",
    t: Number.isFinite(p.t) ? p.t : 0,
    answers: Array.isArray(p.answers) ? [...p.answers] : [],
    clicked: Array.isArray(p.clicked) ? [...new Set(p.clicked)] : [],
    skipped: Array.isArray(p.skipped) ? [...new Set(p.skipped)] : [],
    encountered: Array.isArray(p.encountered) ? [...new Set(p.encountered)] : [],
    read: Array.isArray(p.read) ? [...new Set(p.read)] : [],
    paused: Boolean(p.paused),
    done: Boolean(p.done),
    migrated: Boolean(p.migrated),
  };
}

export function defaultOptions() {
  return {
    captions: true,
    muted: false,
    size: 1,
    volume: 100,
    speed: 1,
  };
}

export class Store {
  constructor(story) {
    this.story = story;
    this.errorText = "";
    this.db = {
      auto: null,
      slots: [null, null, null],
      pins: [],
      hasSeenOpening: false,
    };
    this.options = defaultOptions();
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          this.db.hasSeenOpening = Boolean(parsed.hasSeenOpening);
          this.db.pins = Array.isArray(parsed.pins)
            ? [...new Set(parsed.pins.filter((id) => typeof id === "string"))]
            : [];
          if (parsed.auto) {
            const clean = this.story.clean(parsed.auto);
            this.db.auto = clean || null;
          }
          if (Array.isArray(parsed.slots)) {
            for (let i = 0; i < 3; i++) {
              const s = parsed.slots[i];
              if (s && s.record) {
                const clean = this.story.clean(s.record);
                if (clean) {
                  this.db.slots[i] = { record: clean, date: s.date || new Date().toISOString() };
                }
              }
            }
          }
        }
      }
    } catch (_) {
      this.errorText = "旧存档无法读取，已重置本次进度。";
    }

    try {
      const optRaw = localStorage.getItem(OPT_KEY);
      if (optRaw) {
        const o = JSON.parse(optRaw);
        if (o && typeof o === "object") {
          this.options = {
            captions: typeof o.captions === "boolean" ? o.captions : true,
            muted: typeof o.muted === "boolean" ? o.muted : false,
            size: Number.isInteger(o.size) && o.size >= 0 && o.size <= 2 ? o.size : 1,
            volume: Number.isFinite(o.volume) ? Math.max(0, Math.min(100, Math.round(o.volume))) : 100,
            speed: SPEED_RATES.includes(o.speed) ? o.speed : 1,
          };
        }
      }
    } catch (_) {
      this.options = defaultOptions();
    }
  }

  flush() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(this.db));
      this.errorText = "";
      return true;
    } catch (_) {
      this.errorText = "暂时无法写入浏览器存档，本次进度仅在当前页面保留。";
      return false;
    }
  }

  flushOptions() {
    try {
      localStorage.setItem(OPT_KEY, JSON.stringify(this.options));
      return true;
    } catch (_) {
      return false;
    }
  }

  get gain() {
    return this.options.muted ? 0 : this.options.volume / 100;
  }

  get captionScale() {
    return CAPTION_SCALES[this.options.size] ?? 1.0;
  }
}

export function formatSlotDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
