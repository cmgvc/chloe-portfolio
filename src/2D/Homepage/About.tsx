import { useEffect, useRef, useState } from "react";
import PageLayout from "../PageLayout";
import FadeInText from "../../components/FadeIn";

const STEP_VIEWPORTS = 1;

function Facts({ className = "" }: { className?: string }) {
  return (
    <dl className={`grid sm:grid-cols-2 gap-8 text-sm ${className}`}>
      <div>
        <dt className="text-[11px] uppercase tracking-[0.22em] text-clay">
          Based
        </dt>
        <dd className="mt-2 text-ink">Toronto & Ottawa, Canada</dd>
      </div>
      <div>
        <dt className="text-[11px] uppercase tracking-[0.22em] text-clay">
          Languages
        </dt>
        <dd className="mt-2 text-ink leading-relaxed">
          English and French.
          Studying Spanish and Japanese.
        </dd>
      </div>
    </dl>
  );
}

function Portrait() {
  return (
    <figure className="bg-sand p-3 mx-auto w-full max-w-[13.5rem] sm:max-w-[16rem] md:max-w-[18rem] lg:max-w-none">
      <div className="relative aspect-[3/4] overflow-hidden">
        <img
          src="/images/headshot.png"
          alt="Chloe Gavrilovic"
          className="absolute max-w-none"
          style={{
            width: "200%",
            height: "100%",
            left: "-64.87%",
            top: "0%",
          }}
        />
      </div>
    </figure>
  );
}

export const ABOUT_PARAGRAPHS = [
  "These days I'm at Dell writing the software behind the radios that keep your phone connected. Before that I was at Amazon building tools that let a finance team rescue workflows when they failed. I started at McGill in science, studying anatomy and cell biology, then got pulled into software and picked it up as a co-major. Turns out I like figuring out how systems work whether they are cells or code.",
  "Outside of work I have an admittedly niche lineup: karate, soccer, ballroom dancing, herbalism and a lot of reading. I'm also always falling down some new rabbit hole which is right now fencing and wilderness survival skills.",
];

const FOCUSES = [
  {
    title: "Backend and distributed systems",
    body: "Application code for radio products used in wireless networks, and before that, an event-driven AWS platform an Amazon team uses to redrive failed workflows.",
  },
  {
    title: "Embedded engineering",
    body: "Drivers and software for radio products used in wireless networks, plus a lot of debugging on the Linux side.",
  },
  {
    title: "AI engineering",
    body: "AI that does actual work. I built a system that triages thousands of nightly test logs and opens the Jira tickets on its own.",
  },
  {
    title: "Cybersecurity",
    body: "A personal interest I'm digging into right now through a cybersecurity course, especially access, permissions, and spotting when something's off.",
  },
];

export default function About() {
  const [active, setActive] = useState(0);
  const [reduce, setReduce] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const sectionRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(0);
  const pinnedRef = useRef(false);

  const select = (index: number) => {
    activeRef.current = index;
    setActive(index);
  };

  const jumpTo = (index: number) => {
    const section = sectionRef.current;
    if (!section || reduce) {
      select(index);
      return;
    }
    const step = Math.round(window.innerHeight * STEP_VIEWPORTS);
    const start = section.getBoundingClientRect().top + window.scrollY;
    const top = start + step * index + Math.round(step * 0.15);
    select(index);
    window.scrollTo({ top, behavior: "instant" });
  };

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduce(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reduce) {
      if (section) section.style.height = "";
      if (frameRef.current) {
        frameRef.current.style.transform = "";
        delete frameRef.current.dataset.shift;
      }
      return;
    }

    const stepSize = () => Math.round(window.innerHeight * STEP_VIEWPORTS);
    if (frameRef.current) {
      frameRef.current.style.transform = "";
      delete frameRef.current.dataset.shift;
    }

    const onScroll = () => {
      const start = section.getBoundingClientRect().top + window.scrollY;
      const step = stepSize();
      const scrolled = window.scrollY - start;
      const runway = step * FOCUSES.length;
      if (scrolled < 0) {
        pinnedRef.current = false;
        if (activeRef.current !== 0) select(0);
      } else if (scrolled >= runway) {
        pinnedRef.current = false;
        if (activeRef.current !== FOCUSES.length - 1) select(FOCUSES.length - 1);
      } else {
        pinnedRef.current = true;
        const index = Math.min(FOCUSES.length - 1, Math.floor(scrolled / step));
        if (index !== activeRef.current) select(index);
      }
    };

    const onResize = () => {
      section.style.height = `${window.innerHeight + stepSize() * FOCUSES.length}px`;
      onScroll();
    };

    onResize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [reduce]);

  return (
    <PageLayout
      label="About"
      title="What I do"
      divId="about-div"
      icon={null}
      pin={reduce ? undefined : { sectionRef, frameRef }}
      after={
        reduce ? undefined : (
          <div className="lg:hidden px-6 pt-10">
            <Facts />
            <div className="pt-10">
              <Portrait />
            </div>
          </div>
        )
      }
    >
      <div className="grid lg:grid-cols-[minmax(0,1.3fr)_minmax(220px,0.7fr)] gap-12 lg:gap-20 items-start w-full text-left">
        <div>
          <FadeInText>
            <p className="text-ink/90 leading-relaxed">{ABOUT_PARAGRAPHS[0]}</p>
          </FadeInText>

          <FadeInText delay={0.1}>
            <p className="mt-4 text-mist leading-relaxed">{ABOUT_PARAGRAPHS[1]}</p>
          </FadeInText>

          <ul className={`${reduce ? "mt-10" : "mt-6"} border-t border-line`}>
            {FOCUSES.map((focus, i) => {
              const on = active === i;
              return (
                <FadeInText
                  key={focus.title}
                  delay={0.15 + i * 0.06}
                  className="border-b border-line"
                >
                  <li>
                    <button
                      type="button"
                      onMouseEnter={() => {
                        if (!pinnedRef.current) select(i);
                      }}
                      onFocus={() => select(i)}
                      onClick={() => jumpTo(i)}
                      className={`w-full text-left ${reduce ? "py-5" : "py-3"} pl-4 border-l-2 transition-colors duration-300 ${on
                        ? "border-clay bg-sand/50"
                        : "border-transparent hover:bg-sand/30"
                        }`}
                    >
                      <span className="flex items-baseline gap-4">
                        <span className="text-[11px] tracking-[0.18em] text-clay">
                          0{i + 1}
                        </span>
                        <span
                          className={`font-display text-2xl transition-colors ${on ? "text-ink" : "text-mist"
                            }`}
                        >
                          {focus.title}
                        </span>
                      </span>
                      <span
                        className={`grid transition-all duration-300 ${on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                          }`}
                      >
                        <span className="overflow-hidden">
                          <span className="block pt-2 pl-9 text-sm leading-relaxed text-mist max-w-xl">
                            {focus.body}
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                </FadeInText>
              );
            })}
          </ul>

          <FadeInText
            delay={0.35}
            className={reduce ? undefined : "max-lg:hidden"}
          >
            <Facts className={reduce ? "mt-10" : "mt-6"} />
          </FadeInText>
        </div>

        <FadeInText
          delay={0.15}
          className={`${reduce ? "" : "hidden lg:block"} lg:sticky lg:top-24 w-full`}
        >
          <Portrait />
        </FadeInText>
      </div>
    </PageLayout>
  );
}
