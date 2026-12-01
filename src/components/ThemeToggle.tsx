import { useTheme } from "../theme/Theme";

const icon = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.4,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function Sun() {
  return (
    <svg {...icon}>
      <circle cx="12" cy="12" r="3.4" />
      <path d="M12 3.2v2.1M12 18.7v2.1M3.2 12h2.1M18.7 12h2.1M5.8 5.8l1.5 1.5M16.7 16.7l1.5 1.5M18.2 5.8l-1.5 1.5M7.3 16.7l-1.5 1.5" />
    </svg>
  );
}

function Moon() {
  return (
    <svg {...icon}>
      <path d="M15.6 16.2A6.4 6.4 0 0 1 8.4 5.6 6.7 6.7 0 1 0 15.6 16.2z" />
    </svg>
  );
}

export default function ThemeToggle() {
  const { night, toggle } = useTheme();

  return (
    <button
      type="button"
      className="inline-flex h-8 w-8 items-center justify-center text-mist hover:text-ink transition-colors"
      aria-pressed={night}
      aria-label={night ? "Switch to day" : "Switch to night"}
      onClick={toggle}
    >
      {night ? <Sun /> : <Moon />}
    </button>
  );
}
