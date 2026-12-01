import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { torontoIsNight } from "./toronto";

type Choice = "auto" | "day" | "night";

const STORAGE_KEY = "cg-theme";

type ThemeValue = {
  night: boolean;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeValue>({
  night: false,
  toggle: () => {},
});

function storedChoice(): Choice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "day" || saved === "night") return saved;
  } catch {
    /* private mode */
  }
  return "auto";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useState<Choice>(storedChoice);
  const [clockNight, setClockNight] = useState(() => torontoIsNight());

  useEffect(() => {
    const tick = () => setClockNight(torontoIsNight());
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const night = choice === "auto" ? clockNight : choice === "night";

  useEffect(() => {
    document.documentElement.dataset.theme = night ? "night" : "day";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", night ? "#1C1916" : "#F3EFE7");
  }, [night]);

  const toggle = () => {
    const next = night ? "day" : "night";
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* private mode */
    }
    setChoice(next);
  };

  return (
    <ThemeContext.Provider value={{ night, toggle }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function cssColor(name: string, fallback: string) {
  const raw = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
  return raw ? `rgb(${raw})` : fallback;
}
