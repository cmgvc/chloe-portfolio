import { useEffect, useState } from "react";

export default function BackToTop() {
  const [visible, setVisible] = useState(false);
  const [byTower, setByTower] = useState(false);

  useEffect(() => {
    const update = () => {
      setVisible(window.scrollY > window.innerHeight * 0.55);
      const tower = document.querySelector(".cell-tower");
      setByTower(
        !!tower && tower.getBoundingClientRect().top < window.innerHeight,
      );
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const toTop = () => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <button
      type="button"
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={toTop}
      className={`fixed bottom-5 z-40 inline-flex h-8 w-8 items-center justify-center text-mist/70 transition-[right,transform,opacity] duration-300 hover:text-ink motion-reduce:transition-none ${
        byTower ? "right-1/2 translate-x-1/2" : "right-5 translate-x-0"
      } ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 19V6M7 11l5-5 5 5" />
      </svg>
    </button>
  );
}
