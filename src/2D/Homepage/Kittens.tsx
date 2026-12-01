import { useState } from "react";
import { useTheme } from "../../theme/Theme";
import "./Kittens.css";

type Box = { left: number; top: number; width: number; height: number };

type Kitten = {
  id: string;
  name: string;
  line: string;
  night: string;
  box: Box;
  nightBox: Box;
  bubbleAt: string;
  nightBubbleAt: string;
  bubbleBottom: string;
  nightBubbleBottom: string;
  tailAt: string;
  nightTailAt: string;
  shape?: string;
};

const KITTENS: Kitten[] = [
  {
    id: "romeo",
    name: "Romeo",
    line: "Romeo approves this PR.",
    night: "Romeo curled up for the night.",
    box: { left: 6.4, top: 64, width: 20.5, height: 33.3 },
    nightBox: { left: 7.9, top: 77, width: 21.2, height: 19.4 },
    bubbleAt: "70%",
    nightBubbleAt: "28%",
    bubbleBottom: "calc(100% + 0.2rem)",
    nightBubbleBottom: "46%",
    tailAt: "50%",
    nightTailAt: "32%",
  },
  {
    id: "miko",
    name: "Miko",
    line: "Miko signed off.",
    night: "Miko's hacker hours.",
    box: { left: 74.78, top: 76.58, width: 20.67, height: 21.26 },
    nightBox: { left: 77.5, top: 63.2, width: 17.2, height: 30.3 },
    bubbleAt: "48%",
    nightBubbleAt: "70%",
    bubbleBottom: "42%",
    nightBubbleBottom: "calc(100% + 0.15rem)",
    tailAt: "32%",
    nightTailAt: "64%",
    shape:
      "polygon(1.8% 56.4%, 5% 25.3%, 16.1% 16.8%, 26.8% 8.5%, 39.5% 2.2%, 64.7% 0.9%, 80.8% 9.3%, 93% 24.5%, 99% 51.4%, 95.8% 78.3%, 79.8% 94%, 54.7% 99.1%, 37.5% 95.8%, 21.2% 86.5%, 8.2% 82.4%, 1% 66.2%)",
  },
];

function NightCats() {
  return (
    <span className="kitten-night" aria-hidden="true">
      <span className="kitten-veil kitten-veil-romeo" />
      <span className="kitten-veil kitten-veil-miko" />
      <span className="kitten-pose kitten-pose-sleep">
        <span className="kitten-pose-body" />
        <span className="kitten-pose-lines" />
      </span>
      <span className="kitten-pose kitten-pose-awake">
        <span className="kitten-pose-body" />
        <span className="kitten-pose-lines" />
      </span>
    </span>
  );
}

export default function Kittens() {
  const [speaking, setSpeaking] = useState<string | null>(null);
  const { night } = useTheme();

  return (
    <>
      {night ? <NightCats /> : null}
      {KITTENS.map((kitten) => {
        const open = speaking === kitten.id;
        const show = () => setSpeaking(kitten.id);
        const hide = () => setSpeaking((current) => (current === kitten.id ? null : current));
        const box = night ? kitten.nightBox : kitten.box;
        return (
          <span
            key={kitten.id}
            className={`kitten-cameo kitten-cameo-${kitten.id}${open ? " is-speaking" : ""}`}
            style={{
              left: `${box.left}%`,
              top: `${box.top}%`,
              width: `${box.width}%`,
              height: `${box.height}%`,
            }}
          >
            <button
              type="button"
              className="kitten-hit"
              style={kitten.shape ? { clipPath: kitten.shape } : undefined}
              aria-expanded={open}
              aria-label={kitten.name}
              onPointerEnter={show}
              onPointerLeave={hide}
              onFocus={show}
              onBlur={hide}
            />
            {open ? (
              <span
                className="kitten-bubble"
                role="status"
                style={{
                  left: night ? kitten.nightBubbleAt : kitten.bubbleAt,
                  bottom: night ? kitten.nightBubbleBottom : kitten.bubbleBottom,
                  ["--tail-at" as string]: night ? kitten.nightTailAt : kitten.tailAt,
                }}
              >
                {night ? kitten.night : kitten.line}
              </span>
            ) : null}
          </span>
        );
      })}
    </>
  );
}
