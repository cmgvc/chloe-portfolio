import { useEffect, useRef } from "react";
import "./SignalCursor.css";
import { cssColor } from "../../theme/Theme";
import {
  emitPing,
  emitTowerReply,
  getTowerAntenna,
  subscribePing,
  HANDSHAKE_COLOR,
  HANDSHAKE_OPACITY,
  HANDSHAKE_PULSE_BOOST,
  HANDSHAKE_RADIUS,
  PING_COLOR,
  PING_RIPPLE_MAX_RADIUS,
  PING_RIPPLE_MS,
  PING_SPEED_PX_MS,
  PING_TRAVEL_MS,
  type AntennaPoint,
} from "./signalBus";

/** How long one pulse takes at the top of the page, far from the tower, in milliseconds. */
export const PULSE_FAR_MS = 2100;
/** How long one pulse takes beside the tower, in milliseconds. */
export const PULSE_NEAR_MS = 640;
/** Starting radius, in CSS pixels — just clear of the pointer. */
export const PULSE_MIN_RADIUS = 8;
/** Final radius of a pulse, in CSS pixels. */
export const PULSE_MAX_RADIUS = 32;
export const PULSE_LINE_WIDTH = 1.45;
/** Clay — matches tailwind `clay`. */
export const PULSE_COLOR = "#8C4A34";
export const PULSE_OPACITY = 0.5;

/** How wide the pointer pulse opens, aimed at the tower. */
export const PULSE_ARC_SPAN = (92 * Math.PI) / 180;
/** Extra yaw when the tower sits half a screen to one side. Far below the fold, the true angle is almost straight down, so this is what turns the arc at the edges. */
const AIM_SIDE_YAW = (54 * Math.PI) / 180;
/** Vertical distance within which the arc trusts the real tower angle. */
const AIM_CLOSE_DY = 320;

function aimHeading(dx: number, dy: number) {
  const trueHeading = Math.atan2(dy, dx);
  const down = dy >= 0 ? Math.PI / 2 : -Math.PI / 2;
  const side = Math.max(-1, Math.min(1, dx / (window.innerWidth * 0.42)));
  const exaggerated = down - side * AIM_SIDE_YAW;
  const closeness = Math.min(1, AIM_CLOSE_DY / Math.max(AIM_CLOSE_DY, Math.abs(dy)));
  return trueHeading * closeness + exaggerated * (1 - closeness);
}

/**
 * 0 beside the tower, 1 at the top of the page.
 * The far end is the tower's place down the page, so the tempo climbs the whole way there.
 */
function distanceMix(dx: number, dy: number) {
  const dist = Math.hypot(dx, dy);
  const reach = Math.abs(dy) + Math.max(0, window.scrollY);
  const far = Math.max(reach, window.innerHeight);
  return Math.min(1, Math.max(0, dist / far));
}

function pulseDuration(dx: number, dy: number) {
  return lerp(PULSE_NEAR_MS, PULSE_FAR_MS, distanceMix(dx, dy));
}

const MAX_DPR = 2;
const HANDSHAKE_FADE_TAU_MS = 110;

type Pulse = {
  /** 0 at the start of a cycle, 1 when the ring has expanded and faded. */
  progress: number;
};

type Packet = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  born: number;
};

type Ripple = {
  x: number;
  y: number;
  born: number;
};

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export default function SignalCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mediaReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mediaCoarse = window.matchMedia("(pointer: coarse)");

    let disabled = mediaReduce.matches || mediaCoarse.matches;
    let raf = 0;
    let running = false;
    let pointerInside = false;
    let pointerX = 0;
    let pointerY = 0;
    let lastTickAt = 0;
    let pulse: Pulse | null = null;
    let handshakeFade = 0;
    const packets: Packet[] = [];
    const ripples: Ripple[] = [];

    const quiet = () => {
      pulse = null;
      packets.length = 0;
      ripples.length = 0;
      handshakeFade = 0;
      pointerInside = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      stop();
    };

    const syncCanvas = () => {
      const hide = disabled;
      canvas.style.display = hide ? "none" : "";
      if (hide) quiet();
    };

    const setDisabled = (next: boolean) => {
      disabled = next;
      syncCanvas();
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      running = false;
      lastTickAt = 0;
    };

    const hasWork = () =>
      pointerInside || !!pulse || packets.length > 0 || ripples.length > 0;

    const drawPulse = (boost: number, antenna: AntennaPoint | null) => {
      if (!pulse) return;
      const dx = antenna ? antenna.x - pointerX : 0;
      const dy = antenna ? antenna.y - pointerY : -1;
      const aimed = !!antenna && Math.hypot(dx, dy) >= 8;
      const heading = aimed ? aimHeading(dx, dy) : Math.atan2(dy, dx);
      const half = aimed ? PULSE_ARC_SPAN / 2 : Math.PI;
      const t = pulse.progress;
      const radius =
        PULSE_MIN_RADIUS +
        (PULSE_MAX_RADIUS - PULSE_MIN_RADIUS) * easeInOut(t);
      ctx.lineCap = "round";
      ctx.strokeStyle = cssColor("--clay", PULSE_COLOR);
      ctx.lineWidth = PULSE_LINE_WIDTH;
      ctx.globalAlpha = PULSE_OPACITY * Math.sin(t * Math.PI) * boost;
      ctx.beginPath();
      ctx.arc(pointerX, pointerY, radius, heading - half, heading + half);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    const drawHandshake = (antenna: AntennaPoint, fade: number) => {
      if (fade <= 0.01) return;
      ctx.lineCap = "round";
      ctx.strokeStyle = cssColor("--ink", HANDSHAKE_COLOR);
      ctx.lineWidth = 1;
      ctx.globalAlpha = HANDSHAKE_OPACITY * fade;
      ctx.setLineDash([3, 4]);
      ctx.lineDashOffset = -performance.now() / 40;
      ctx.beginPath();
      ctx.moveTo(pointerX, pointerY);
      ctx.lineTo(antenna.x, antenna.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      ctx.globalAlpha = 1;
    };

    const drawPackets = (now: number) => {
      ctx.lineCap = "round";
      const ping = cssColor("--clay", PING_COLOR);
      ctx.fillStyle = ping;
      ctx.strokeStyle = ping;
      ctx.lineWidth = 1.2;

      for (let i = packets.length - 1; i >= 0; i--) {
        const packet = packets[i];
        const trip = Math.hypot(packet.x1 - packet.x0, packet.y1 - packet.y0);
        const travelMs = Math.max(PING_TRAVEL_MS, trip / PING_SPEED_PX_MS);
        const t = (now - packet.born) / travelMs;
        if (t >= 1) {
          ripples.push({ x: packet.x1, y: packet.y1, born: now });
          emitTowerReply();
          packets.splice(i, 1);
          continue;
        }
        const p = easeInOut(Math.max(0, t));
        const x = lerp(packet.x0, packet.x1, p);
        const y = lerp(packet.y0, packet.y1, p);
        ctx.globalAlpha = 0.7 * (1 - t * 0.2);
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const drawRipples = (now: number) => {
      ctx.lineCap = "round";
      ctx.strokeStyle = cssColor("--clay", PING_COLOR);
      ctx.lineWidth = 1.1;

      for (let i = ripples.length - 1; i >= 0; i--) {
        const ripple = ripples[i];
        const t = (now - ripple.born) / PING_RIPPLE_MS;
        if (t >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const radius = 4 + PING_RIPPLE_MAX_RADIUS * easeOutCubic(t);
        ctx.globalAlpha = 0.48 * (1 - t);
        ctx.beginPath();
        ctx.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        if (t > 0.18) {
          const t2 = (t - 0.18) / 0.82;
          ctx.globalAlpha = 0.28 * (1 - t2);
          ctx.beginPath();
          ctx.arc(
            ripple.x,
            ripple.y,
            4 + PING_RIPPLE_MAX_RADIUS * 0.62 * easeOutCubic(t2),
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    };

    const launchPing = (from: AntennaPoint) => {
      if (disabled) return;
      const antenna = getTowerAntenna();
      if (!antenna) return;
      packets.push({
        x0: from.x,
        y0: from.y,
        x1: antenna.x,
        y1: antenna.y,
        born: performance.now(),
      });
      start();
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (disabled) return;

      const dt = lastTickAt ? now - lastTickAt : 16;
      lastTickAt = now;

      const antenna = getTowerAntenna();
      const duration =
        antenna && pointerInside
          ? pulseDuration(antenna.x - pointerX, antenna.y - pointerY)
          : PULSE_FAR_MS;

      if (pointerInside) {
        if (!pulse) pulse = { progress: 0 };
        pulse.progress += dt / duration;
        if (pulse.progress >= 1) pulse.progress %= 1;
      } else if (pulse) {
        pulse.progress += dt / PULSE_FAR_MS;
        if (pulse.progress >= 1) pulse = null;
      }

      const inRange =
        !!antenna &&
        pointerInside &&
        Math.hypot(pointerX - antenna.x, pointerY - antenna.y) <=
          HANDSHAKE_RADIUS;
      const fadeK = 1 - Math.exp(-Math.max(dt, 0) / HANDSHAKE_FADE_TAU_MS);
      handshakeFade += ((inRange ? 1 : 0) - handshakeFade) * fadeK;
      if (handshakeFade < 0.001) handshakeFade = 0;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (antenna) drawHandshake(antenna, handshakeFade);
      drawPackets(now);
      drawRipples(now);
      if (pulse) {
        const boost = lerp(1, HANDSHAKE_PULSE_BOOST, handshakeFade);
        drawPulse(boost, antenna);
      }

      if (!hasWork()) {
        stop();
      }
    };

    const start = () => {
      if (running || disabled) return;
      running = true;
      lastTickAt = 0;
      raf = requestAnimationFrame(tick);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (disabled) return;
      if (event.pointerType !== "mouse") return;

      pointerInside = true;
      pointerX = event.clientX;
      pointerY = event.clientY;
      start();
    };

    const onPointerLeave = () => {
      pointerInside = false;
    };

    const onClick = (event: MouseEvent) => {
      if (disabled) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("a, button, input, [role='link'], [role='button'], [data-terminal]")) return;
      emitPing({ x: event.clientX, y: event.clientY });
    };

    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else if (hasWork()) {
        start();
      }
    };

    const onMediaChange = () => {
      setDisabled(mediaReduce.matches || mediaCoarse.matches);
    };

    resize();
    setDisabled(disabled);

    const unsubscribePing = subscribePing((point) => launchPing(point));

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("click", onClick, { passive: true });
    document.documentElement.addEventListener("mouseleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);
    mediaReduce.addEventListener("change", onMediaChange);
    mediaCoarse.addEventListener("change", onMediaChange);

    return () => {
      stop();
      unsubscribePing();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("click", onClick);
      document.documentElement.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      mediaReduce.removeEventListener("change", onMediaChange);
      mediaCoarse.removeEventListener("change", onMediaChange);
    };
  }, []);

  return <canvas ref={canvasRef} className="signal-cursor" aria-hidden="true" />;
}
