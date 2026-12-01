import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import "./RadioTuner.css";

type Band = {
  id: string;
  label: string;
  from: number;
  to: number;
  mhz: number;
  name: string;
  note: string;
};

/** Each window is 16 MHz. Carriers sit off-center so the middle of a band is still noise. */
const BANDS: Band[] = [
  {
    id: "vhf",
    label: "VHF",
    from: 150,
    to: 166,
    mhz: 152.75,
    name: "Land mobile",
    note: "Voice channels. The radio stays on them, or it doesn't.",
  },
  {
    id: "uhf",
    label: "UHF",
    from: 450,
    to: 466,
    mhz: 462.55,
    name: "Repeater",
    note: "Listen here, answer a little higher.",
  },
  {
    id: "seven",
    label: "700",
    from: 764,
    to: 780,
    mhz: 767.05,
    name: "700 MHz",
    note: "Less spectrum, so the radio cannot wander.",
  },
  {
    id: "eight",
    label: "800",
    from: 850,
    to: 866,
    mhz: 863.125,
    name: "Trunked",
    note: "The system picks the channel. The radio follows.",
  },
];

/** Distance at which the carrier lifts out of the noise floor. */
const ATTRACT_MHZ = 4;
/** Distance that counts as on-channel. */
const LOCK_MHZ = 1.65;
/** How far you can drift before a lock lets go. */
const UNLOCK_MHZ = 2.5;
/** On release, pull in from this far and lock. */
const AFC_MHZ = 2.6;
/** How long you have to hold still on a carrier before it locks under the pointer. */
const DWELL_MS = 220;
const START_TUNE = 0.62 / BANDS.length;

const INK = "#241F1B";
const CLAY = "#8C4A34";

function paint() {
  const style = getComputedStyle(document.documentElement);
  const channel = (name: string, fallback: string) => {
    const raw = style.getPropertyValue(name).trim();
    return raw ? `rgb(${raw})` : fallback;
  };
  const inkRaw = style.getPropertyValue("--ink").trim();
  const ink = channel("--ink", INK);
  const clay = channel("--clay", CLAY);
  return {
    ink,
    clay,
    inkSoft: inkRaw ? `rgb(${inkRaw} / 0.5)` : "rgba(36, 31, 27, 0.5)",
  };
}
const MAX_DPR = 2;

type Reading = {
  index: number;
  local: number;
  band: Band;
  mhz: number;
};

type Model = {
  tune: number;
  lockId: string | null;
  found: string[];
  live: string;
};

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function readTune(tune: number): Reading {
  const x = Math.min(Math.max(tune, 0), 0.999999);
  const scaled = x * BANDS.length;
  const index = Math.floor(scaled);
  const local = scaled - index;
  const band = BANDS[index];
  const mhz = band.from + local * (band.to - band.from);
  return { index, local, band, mhz };
}

function formatMhz(mhz: number) {
  return mhz.toFixed(3);
}

function carrierLocal(band: Band) {
  return (band.mhz - band.from) / (band.to - band.from);
}

function Meter({ strength }: { strength: number }) {
  const lit = Math.round(Math.min(1, Math.max(0, strength)) * 9);
  return (
    <div className="flex items-end gap-[3px]" aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`block w-[3px] ${i < lit ? "bg-clay" : "bg-line"}`}
          style={{ height: `${6 + i}px` }}
        />
      ))}
    </div>
  );
}

export default function RadioTuner() {
  const trackRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tuneRef = useRef(START_TUNE);
  const lockRef = useRef<string | null>(null);
  const foundRef = useRef<Set<string>>(new Set());
  const dwellRef = useRef(0);
  const liveRef = useRef("");
  const draggingRef = useRef(false);
  const bandRef = useRef(0);

  const [model, setModel] = useState<Model>({
    tune: START_TUNE,
    lockId: null,
    found: [],
    live: "",
  });

  const push = useCallback((live?: string) => {
    if (live) liveRef.current = live;
    setModel({
      tune: tuneRef.current,
      lockId: lockRef.current,
      found: Array.from(foundRef.current),
      live: liveRef.current,
    });
  }, []);

  const settle = useCallback(
    (snap: boolean) => {
      const reading = readTune(tuneRef.current);
      const dist = Math.abs(reading.mhz - reading.band.mhz);
      const grab = dist <= LOCK_MHZ || (snap && dist <= AFC_MHZ);
      if (!grab) {
        if (
          lockRef.current &&
          (lockRef.current !== reading.band.id || dist > UNLOCK_MHZ)
        ) {
          lockRef.current = null;
          dwellRef.current = 0;
          push();
        }
        return;
      }

      if (snap) {
        tuneRef.current =
          (reading.index + carrierLocal(reading.band)) / BANDS.length;
      }

      const added = !foundRef.current.has(reading.band.id);
      lockRef.current = reading.band.id;
      foundRef.current.add(reading.band.id);
      dwellRef.current = DWELL_MS;

      if (!added && !snap) return;

      if (!added) {
        push();
        return;
      }

      const size = foundRef.current.size;
      const live =
        size === BANDS.length
          ? `All four carriers locked. ${reading.band.name}.`
          : `${reading.band.label} locked. ${reading.band.name}. ${size} of ${BANDS.length}.`;
      push(live);
    },
    [push],
  );

  const commitTune = useCallback(
    (next: number) => {
      tuneRef.current = Math.min(1, Math.max(0, next));
      const reading = readTune(tuneRef.current);
      const dist = Math.abs(reading.mhz - reading.band.mhz);
      if (
        lockRef.current &&
        (reading.band.id !== lockRef.current || dist > UNLOCK_MHZ)
      ) {
        lockRef.current = null;
        dwellRef.current = 0;
      } else if (dist > LOCK_MHZ) {
        dwellRef.current = 0;
      }
      push();
    },
    [push],
  );

  const jumpTo = useCallback(
    (index: number) => {
      const band = BANDS[index];
      const found = foundRef.current.has(band.id);
      const local = found ? carrierLocal(band) : 0.5;
      tuneRef.current = (index + local) / BANDS.length;
      bandRef.current = index;
      if (found) {
        lockRef.current = band.id;
        dwellRef.current = DWELL_MS;
      } else {
        lockRef.current = null;
        dwellRef.current = 0;
      }
      push();
    },
    [push],
  );

  useEffect(() => {
    const track = trackRef.current;
    const canvas = canvasRef.current;
    if (!track || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = media.matches;
    let raf = 0;
    let running = false;
    let lastTick = 0;
    let onscreen = true;
    let cssWidth = 1;
    let cssHeight = 1;

    const resize = () => {
      const rect = track.getBoundingClientRect();
      cssWidth = Math.max(1, rect.width);
      cssHeight = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.max(1, Math.floor(cssWidth * dpr));
      canvas.height = Math.max(1, Math.floor(cssHeight * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (now: number) => {
      const reading = readTune(tuneRef.current);
      const dist = Math.abs(reading.mhz - reading.band.mhz);
      const locked = lockRef.current === reading.band.id && dist <= UNLOCK_MHZ;
      const strength = locked ? 1 : Math.max(0, 1 - dist / ATTRACT_MHZ);
      const width = cssWidth;
      const height = cssHeight;

      ctx.clearRect(0, 0, width, height);
      const colors = paint();

      const gap = 2;
      const count = Math.max(42, Math.min(78, Math.floor(width / 6)));
      const barW = (width - gap * (count - 1)) / count;
      const carrier = carrierLocal(reading.band) * (count - 1);
      const sigma = 1.85;

      for (let i = 0; i < count; i++) {
        const flicker = reduce ? 0 : hash(i * 2.3 + Math.floor(now / 80)) * 0.1;
        const floor = 0.15 + hash(i * 8.2) * 0.15 + flicker;
        const gauss = Math.exp(-((i - carrier) ** 2) / (2 * sigma * sigma));
        const peak = strength * gauss;
        const mag = Math.min(0.98, floor * (1 - peak * 0.9) + peak * 1.15);
        const barH = Math.max(1, mag * (height - 2));
        ctx.fillStyle = peak > 0.08 ? colors.clay : colors.inkSoft;
        ctx.fillRect(i * (barW + gap), height - barH, Math.max(1, barW), barH);
      }

      const cursor = reading.local * width;
      ctx.strokeStyle = locked ? colors.clay : colors.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cursor + 0.5, 0);
      ctx.lineTo(cursor + 0.5, height);
      ctx.stroke();
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      running = false;
      lastTick = 0;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(50, lastTick ? now - lastTick : 16);
      lastTick = now;

      const reading = readTune(tuneRef.current);
      const dist = Math.abs(reading.mhz - reading.band.mhz);
      const held =
        lockRef.current === reading.band.id && dist <= UNLOCK_MHZ;

      if (held) {
        dwellRef.current = DWELL_MS;
      } else if (dist <= LOCK_MHZ) {
        dwellRef.current += dt;
        if (dwellRef.current >= DWELL_MS) settle(false);
      } else if (lockRef.current) {
        lockRef.current = null;
        dwellRef.current = 0;
        push();
      } else {
        dwellRef.current = 0;
      }

      draw(now);
    };

    const start = () => {
      if (running) return;
      running = true;
      lastTick = 0;
      raf = requestAnimationFrame(tick);
    };

    const onMedia = () => {
      reduce = media.matches;
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else if (onscreen) start();
    };

    resize();
    draw(0);

    const observer = new ResizeObserver(resize);
    observer.observe(track);
    const intersection = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      if (onscreen && !document.hidden) start();
      else stop();
    });
    intersection.observe(track);

    media.addEventListener("change", onMedia);
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      observer.disconnect();
      intersection.disconnect();
      media.removeEventListener("change", onMedia);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [push, settle]);

  const reading = readTune(model.tune);
  const dist = Math.abs(reading.mhz - reading.band.mhz);
  const locked = model.lockId === reading.band.id && dist <= UNLOCK_MHZ;
  const strength = locked ? 1 : Math.max(0, 1 - dist / ATTRACT_MHZ);
  const shown = locked ? reading.band.mhz : reading.mhz;
  const complete = model.found.length === BANDS.length;
  const signal = strength > 0.18;

  let title = "Noise";
  let body = "Sweep the trace. One carrier is hiding in each band.";
  if (locked) {
    title = reading.band.name;
    body = reading.band.note;
  } else if (signal) {
    title = "Signal";
    body = "Hold still.";
  } else if (complete) {
    title = "Band clear";
    body = "Four carriers. Keeping them there is the work.";
  }

  const tuneToPointer = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const fraction = Math.min(
      0.999,
      Math.max(0, (clientX - rect.left) / rect.width),
    );
    commitTune((bandRef.current + fraction) / BANDS.length);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const localStep = event.shiftKey ? 0.08 : 0.02;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const { index, local } = readTune(tuneRef.current);
      const next = Math.min(
        0.999,
        Math.max(0, local + (event.key === "ArrowRight" ? localStep : -localStep)),
      );
      bandRef.current = index;
      commitTune((index + next) / BANDS.length);
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const { index } = readTune(tuneRef.current);
      const next =
        event.key === "ArrowUp"
          ? Math.min(BANDS.length - 1, index + 1)
          : Math.max(0, index - 1);
      jumpTo(next);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      jumpTo(0);
    } else if (event.key === "End") {
      event.preventDefault();
      jumpTo(BANDS.length - 1);
    }
  };

  const reset = () => {
    foundRef.current = new Set();
    lockRef.current = null;
    dwellRef.current = 0;
    bandRef.current = 0;
    tuneRef.current = START_TUNE;
    push("Dial cleared.");
  };

  return (
    <div id="radio-tuner" className="bg-sand/80 px-4 py-4 sm:px-5 select-none">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[11px] uppercase tracking-[0.22em] text-clay">
          Receiver
        </p>
        <div className="flex items-baseline gap-3">
          {model.found.length > 0 ? (
            <button
              type="button"
              onClick={reset}
              className="text-[11px] uppercase tracking-[0.16em] text-mist hover:text-ink"
            >
              Reset
            </button>
          ) : null}
          <p className="text-[11px] tabular-nums tracking-[0.16em] text-mist">
            {model.found.length} / {BANDS.length}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-baseline gap-2">
        <p
          className={`font-sans text-4xl font-normal leading-none tabular-nums tracking-tight ${
            locked ? "text-clay" : "text-ink"
          }`}
        >
          {formatMhz(shown)}
        </p>
        <p className="text-[11px] uppercase tracking-[0.18em] text-mist">MHz</p>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-[11px] uppercase tracking-[0.18em] text-mist">
          {reading.band.label}
          <span className="px-1.5 text-line">·</span>
          <span className={locked ? "text-clay" : undefined}>
            {locked ? "Locked" : signal ? "Signal" : "Noise"}
          </span>
        </p>
        <Meter strength={strength} />
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Frequency tuner"
        aria-describedby="radio-tuner-caption"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={1000}
        aria-valuenow={Math.round(model.tune * 1000)}
        aria-valuetext={`${formatMhz(shown)} megahertz, ${reading.band.label}, ${
          locked ? "locked" : signal ? "signal" : "noise"
        }. ${model.found.length} of ${BANDS.length} carriers found.`}
        aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
        className="relative mt-4 h-20 cursor-ew-resize touch-none outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-clay sm:h-24"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          draggingRef.current = true;
          bandRef.current = readTune(tuneRef.current).index;
          tuneToPointer(event.clientX);
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            // Tuning still works if this pointer cannot be captured.
          }
        }}
        onPointerMove={(event) => {
          if (!draggingRef.current) return;
          tuneToPointer(event.clientX);
        }}
        onPointerUp={(event) => {
          if (!draggingRef.current) return;
          draggingRef.current = false;
          try {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          } catch {
            // Release is optional; the lock decision below still runs.
          }
          settle(true);
        }}
        onLostPointerCapture={() => {
          draggingRef.current = false;
        }}
        onKeyDown={onKeyDown}
      >
        <canvas ref={canvasRef} className="radio-tuner absolute inset-0" aria-hidden="true" />
      </div>

      <div className="mt-1.5 flex justify-between text-[10px] tabular-nums tracking-[0.08em] text-mist/80">
        <span>{reading.band.from.toFixed(0)}</span>
        <span>{reading.band.to.toFixed(0)}</span>
      </div>

      <div className="mt-3 flex justify-between gap-2">
        {BANDS.map((band, index) => {
          const on = index === reading.index;
          const found = model.found.includes(band.id);
          return (
            <button
              key={band.id}
              type="button"
              onClick={() => jumpTo(index)}
              aria-pressed={on}
              className={`inline-flex items-center text-[10px] uppercase tracking-[0.16em] transition-colors ${
                on ? "text-ink" : "text-mist hover:text-ink"
              }`}
            >
              <span
                className={`mr-1.5 inline-block h-1.5 w-1.5 ${
                  found ? "bg-clay" : "bg-line"
                }`}
                aria-hidden="true"
              />
              {band.label}
            </button>
          );
        })}
      </div>

      <div id="radio-tuner-caption" className="mt-4 min-h-[4.25rem]">
        <p className="font-display italic text-xl leading-none text-ink">{title}</p>
        <p className="mt-1.5 text-sm leading-snug text-mist">{body}</p>
        {complete && locked ? (
          <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-clay">
            Band clear
          </p>
        ) : null}
      </div>

      <p className="sr-only" aria-live="polite">
        {model.live}
      </p>
    </div>
  );
}
