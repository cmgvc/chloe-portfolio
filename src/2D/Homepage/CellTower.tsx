import { useEffect, useRef, useState } from "react";
import scrollTo from "../../utils/scrollTo";
import {
  registerTower,
  subscribeTowerReply,
  unregisterTower,
  TOWER_ARIA_LABEL,
  TOWER_HREF,
} from "./signalBus";
import "./CellTower.css";
import { useTheme } from "../../theme/Theme";

const REPLY_MS = 900;

export default function CellTower() {
  const antennaRef = useRef<SVGCircleElement>(null);
  const [lit, setLit] = useState(false);
  const [replying, setReplying] = useState(false);
  const { night } = useTheme();

  useEffect(() => {
    const handle = {
      getAntenna: () => {
        const node = antennaRef.current;
        if (!node) return null;
        const rect = node.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return null;
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      },
    };
    registerTower(handle);
    return () => unregisterTower(handle);
  }, []);

  useEffect(() => {
    let timeout = 0;
    const unsubscribe = subscribeTowerReply(() => {
      setReplying(true);
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => setReplying(false), REPLY_MS);
    });
    return () => {
      unsubscribe();
      window.clearTimeout(timeout);
    };
  }, []);

  const className = `cell-tower text-ink${lit ? " is-lit" : ""}${
    replying ? " is-replying" : ""
  }${night ? " is-night" : ""}`;

  return (
    <div className="cell-tower-slot">
      <a
        className={className}
        href={TOWER_HREF}
        aria-label={TOWER_ARIA_LABEL}
        aria-describedby="cell-tower-tooltip"
        onClick={(event) => {
          event.preventDefault();
          scrollTo("radio-tuner");
        }}
        onMouseEnter={() => setLit(true)}
        onMouseLeave={() => setLit(false)}
        onFocus={() => setLit(true)}
        onBlur={() => setLit(false)}
      >
        <svg
          viewBox="0 0 100 206"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.05"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <g opacity="0.48">
            <path d="M16.5 196.5 H83.5" />
            <path d="M20 192.5 H80" />
            <path d="M24 192.5 V196.5" />
            <path d="M50 192.5 V196.5" />
            <path d="M76 192.5 V196.5" />

            <path d="M24.2 192.2 C26.2 140 32.4 86 38.6 48.2" />
            <path d="M75.8 192.2 C73.8 140 67.6 86 61.4 48.2" />
            <path d="M50 192.2 V22" />

            <path d="M25.0 182 H75.0" />
            <path d="M27.2 160 H72.8" />
            <path d="M29.3 139 H70.7" />
            <path d="M31.6 117 H68.4" />
            <path d="M33.5 98 H66.5" />
            <path d="M35.5 78 H64.5" />
            <path d="M37.0 63 H63.0" />
            <path d="M38.5 48 H61.5" />

            <path d="M25.0 182 L72.8 160" />
            <path d="M75.0 182 L27.2 160" />
            <path d="M27.2 160 L70.7 139" />
            <path d="M72.8 160 L29.3 139" />
            <path d="M29.3 139 L68.4 117" />
            <path d="M70.7 139 L31.6 117" />
            <path d="M31.6 117 L66.5 98" />
            <path d="M68.4 117 L33.5 98" />
            <path d="M33.5 98 L64.5 78" />
            <path d="M66.5 98 L35.5 78" />
            <path d="M35.5 78 L63.0 63" />
            <path d="M64.5 78 L37.0 63" />
            <path d="M37.0 63 L61.5 48" />
            <path d="M63.0 63 L38.5 48" />

            <path d="M34 48 H66" />
            <path d="M36.5 48 V44.5 H63.5 V48" />
            <path d="M50 44.5 V16" />
            <path d="M50 35.5 H24" />
            <path d="M50 35.5 H76" />

            <rect
              x="15.5"
              y="26"
              width="13.5"
              height="18"
              rx="0.8"
              transform="rotate(-9 22.25 35)"
            />
            <path d="M17.2 31.2 L27.4 29.5" transform="rotate(-9 22.25 35)" />
            <path d="M17.4 35.2 L27.6 33.5" transform="rotate(-9 22.25 35)" />
            <path d="M17.6 39.2 L27.8 37.5" transform="rotate(-9 22.25 35)" />

            <rect
              x="71"
              y="26"
              width="13.5"
              height="18"
              rx="0.8"
              transform="rotate(9 77.75 35)"
            />
            <path d="M72.6 29.5 L82.8 31.2" transform="rotate(9 77.75 35)" />
            <path d="M72.4 33.5 L82.6 35.2" transform="rotate(9 77.75 35)" />
            <path d="M72.2 37.5 L82.4 39.2" transform="rotate(9 77.75 35)" />
          </g>
          <circle className="tower-lamp" cx="22" cy="34" r="1.7" />
          <circle className="tower-lamp tower-lamp-late" cx="78" cy="34" r="1.7" />
          <circle
            ref={antennaRef}
            id="cell-tower-antenna"
            className="beacon-light"
            cx="50"
            cy="11.5"
            r="3.3"
          />
        </svg>
        {/* <span id="cell-tower-tooltip" role="tooltip" className="cell-tower-tooltip">
          {TOWER_TOOLTIP}
        </span> */}
      </a>
    </div>
  );
}
