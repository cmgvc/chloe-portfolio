import { useEffect, useRef } from "react";
import "./SignalCursor.css";

/** How long one pulse takes while the pointer is still or moving slowly, in milliseconds. */
export const PULSE_SLOW_MS = 1400;
/** How long one pulse takes at full movement strength, in milliseconds. */
export const PULSE_FAST_MS = 1300;
/** Starting radius, in CSS pixels — tight to the pointer. */
export const PULSE_MIN_RADIUS = 4;
/** Final radius of a pulse, in CSS pixels. */
export const PULSE_MAX_RADIUS = 20;
export const PULSE_LINE_WIDTH = 1.1;
/** Clay — matches tailwind `clay`. */
export const PULSE_COLOR = "#8C4A34";
export const PULSE_OPACITY = 0.4;
/** Speed in px/ms that maps to full strength. */
export const SPEED_REF_PX_MS = 0.65;
/** Phase offsets for the extra rings that appear as the pointer speeds up. */
const RING_PHASES = [0, 0.34, 0.67];
/** Exponential smoothing time constant for pointer speed, in milliseconds. */
export const SPEED_SMOOTH_TAU_MS = 90;

const MAX_DPR = 2;
const SPEED_IDLE_MS = 40;

type Pulse = {
  /** 0 at the start of a cycle, 1 when the ring has expanded and faded. */
  progress: number;
};

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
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
    let lastX = 0;
    let lastY = 0;
    let lastMoveAt = 0;
    let lastTickAt = 0;
    let hasSample = false;
    let instantSpeed = 0;
    let smoothedSpeed = 0;
    let pulse: Pulse | null = null;

    const setDisabled = (next: boolean) => {
      disabled = next;
      canvas.style.display = disabled ? "none" : "";
      if (disabled) {
        pulse = null;
        pointerInside = false;
        hasSample = false;
        instantSpeed = 0;
        smoothedSpeed = 0;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        stop();
      }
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

    const strengthFromSpeed = (speed: number) =>
      Math.min(1, Math.max(0, speed / SPEED_REF_PX_MS));

    const drawPulse = (strength: number) => {
      if (!pulse) return;
      const count = 1 + Math.round(strength * (RING_PHASES.length - 1));
      ctx.lineCap = "round";
      ctx.strokeStyle = PULSE_COLOR;
      ctx.lineWidth = PULSE_LINE_WIDTH;

      for (let i = 0; i < count; i++) {
        const t = (pulse.progress + RING_PHASES[i]) % 1;
        const radius =
          PULSE_MIN_RADIUS +
          (PULSE_MAX_RADIUS - PULSE_MIN_RADIUS) * easeOutCubic(t);
        ctx.globalAlpha = PULSE_OPACITY * (1 - t);
        ctx.beginPath();
        ctx.arc(pointerX, pointerY, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (disabled) return;

      const dt = lastTickAt ? now - lastTickAt : 16;
      lastTickAt = now;
      const targetSpeed = now - lastMoveAt < SPEED_IDLE_MS ? instantSpeed : 0;
      const speedK = 1 - Math.exp(-Math.max(dt, 0) / SPEED_SMOOTH_TAU_MS);
      smoothedSpeed += (targetSpeed - smoothedSpeed) * speedK;
      if (smoothedSpeed < 0.0001) smoothedSpeed = 0;

      const strength = strengthFromSpeed(smoothedSpeed);
      const duration = lerp(PULSE_SLOW_MS, PULSE_FAST_MS, strength);

      if (pointerInside) {
        if (!pulse) pulse = { progress: 0 };
        pulse.progress += dt / duration;
        if (pulse.progress >= 1) pulse.progress %= 1;
      } else if (pulse) {
        pulse.progress += dt / PULSE_SLOW_MS;
        if (pulse.progress >= 1) pulse = null;
      }

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      if (pulse) drawPulse(pointerInside ? strength : 0);

      if (!pointerInside && !pulse) {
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

      const now = performance.now();
      const x = event.clientX;
      const y = event.clientY;
      pointerInside = true;
      pointerX = x;
      pointerY = y;

      if (!hasSample) {
        hasSample = true;
        lastX = x;
        lastY = y;
        lastMoveAt = now;
        start();
        return;
      }

      const moveDt = now - lastMoveAt;
      const dx = x - lastX;
      const dy = y - lastY;
      const dist = Math.hypot(dx, dy);
      if (moveDt > 0) instantSpeed = dist / moveDt;

      lastX = x;
      lastY = y;
      lastMoveAt = now;
      start();
    };

    const onPointerLeave = () => {
      pointerInside = false;
      instantSpeed = 0;
    };

    const onVisibility = () => {
      if (document.hidden) {
        stop();
      } else if (pointerInside || pulse) {
        start();
      }
    };

    const onMediaChange = () => {
      setDisabled(mediaReduce.matches || mediaCoarse.matches);
    };

    resize();
    setDisabled(disabled);

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove);
    document.documentElement.addEventListener("mouseleave", onPointerLeave);
    document.addEventListener("visibilitychange", onVisibility);
    mediaReduce.addEventListener("change", onMediaChange);
    mediaCoarse.addEventListener("change", onMediaChange);

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("mouseleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      mediaReduce.removeEventListener("change", onMediaChange);
      mediaCoarse.removeEventListener("change", onMediaChange);
    };
  }, []);

  return <canvas ref={canvasRef} className="signal-cursor" aria-hidden="true" />;
}
