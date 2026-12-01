import { useState } from "react";
import "./Kittens.css";

type Box = { left: number; top: number; width: number; height: number };

type Kitten = {
  id: string;
  name: string;
  line: string;
  box: Box;
  /** Horizontal anchor for the speech bubble. */
  bubbleAt: string;
  /** How high the bubble sits within the kitten's hit area. */
  bubbleBottom: string;
  /** Where the tail sits along the bubble, so it points at the head. */
  tailAt: string;
  /** Hover shape, as a clip-path. The box stays rectangular so the bubble can sit outside it. */
  shape?: string;
};

const KITTENS: Kitten[] = [
  {
    id: "romeo",
    name: "Romeo",
    line: "Romeo approves this PR.",
    box: { left: 6.4, top: 64, width: 20.5, height: 33.3 },
    bubbleAt: "70%",
    bubbleBottom: "calc(100% + 0.2rem)",
    tailAt: "50%",
  },
  {
    id: "miko",
    name: "Miko",
    line: "Miko signed off.",
    box: { left: 74.78, top: 76.58, width: 20.67, height: 21.26 },
    bubbleAt: "48%",
    bubbleBottom: "42%",
    tailAt: "32%",
    shape:
      "polygon(1.8% 56.4%, 5% 25.3%, 16.1% 16.8%, 26.8% 8.5%, 39.5% 2.2%, 64.7% 0.9%, 80.8% 9.3%, 93% 24.5%, 99% 51.4%, 95.8% 78.3%, 79.8% 94%, 54.7% 99.1%, 37.5% 95.8%, 21.2% 86.5%, 8.2% 82.4%, 1% 66.2%)",
  },
];

export default function Kittens() {
  const [speaking, setSpeaking] = useState<string | null>(null);

  return (
    <>
      {KITTENS.map((kitten) => {
        const open = speaking === kitten.id;
        const show = () => setSpeaking(kitten.id);
        const hide = () => setSpeaking((current) => (current === kitten.id ? null : current));
        return (
          <span
            key={kitten.id}
            className={`kitten-cameo kitten-cameo-${kitten.id}${open ? " is-speaking" : ""}`}
            style={{
              left: `${kitten.box.left}%`,
              top: `${kitten.box.top}%`,
              width: `${kitten.box.width}%`,
              height: `${kitten.box.height}%`,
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
                  left: kitten.bubbleAt,
                  bottom: kitten.bubbleBottom,
                  ["--tail-at" as string]: kitten.tailAt,
                }}
              >
                {kitten.line}
              </span>
            ) : null}
          </span>
        );
      })}
    </>
  );
}
