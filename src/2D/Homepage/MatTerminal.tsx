import { FormEvent, useEffect, useRef, useState } from "react";
import projects from "../../data/projects";
import journey from "../../data/journey";
import { ABOUT_PARAGRAPHS } from "./About";
import { CONTACT_LINKS } from "./Contact";
import scrollTo from "../../utils/scrollTo";

type Dir = "home" | "about" | "projects" | "career" | "contact";

type Line = {
  id: number;
  kind: "in" | "out" | "hint";
  prompt: string;
  text: string;
};

type Target = { kind: "dir"; dir: Dir } | { kind: "file" };

const PLACES: Record<Dir, { id: string; prompt: string }> = {
  home: { id: "home-div", prompt: "~" },
  about: { id: "about-div", prompt: "~/about" },
  projects: { id: "projects-div", prompt: "~/projects" },
  career: { id: "journey-div", prompt: "~/career" },
  contact: { id: "contact-div", prompt: "~/contact" },
};

const FINGERS = [
  { src: "/images/masks/mat-finger-c.png", origin: "67.86% 73.79%" },
  { src: "/images/masks/mat-finger-b.png", origin: "69.44% 75.68%" },
];

const COMMANDS = ["whoami", "cd", "ls", "cat", "help", "clear"];
const DIRS: Dir[] = ["home", "about", "projects", "career", "contact"];

const HELP = [
  "whoami",
  "cd .   ..   ~   home   about   projects   career   contact",
  "ls .   ..   projects   career   contact",
  "cat about",
  "clear",
  "tab completes",
].join("\n");

function parentOf(): Dir {
  return "home";
}

function childrenOf(dir: Dir): Dir[] {
  return dir === "home" ? ["about", "projects", "career", "contact"] : [];
}

function namedDir(name: string): Dir | null {
  if (name === "contacts") return "contact";
  return DIRS.includes(name as Dir) ? (name as Dir) : null;
}

function projectNames() {
  return projects.map((project) => project.name).join("\n");
}

function careerNames() {
  return journey.map((role) => `${role.title}, ${role.subtitle}`).join("\n");
}

function contactNames() {
  return CONTACT_LINKS.map((link) => `${link.label}, ${link.value}`).join("\n");
}

function listDir(dir: Dir) {
  if (dir === "projects") return projectNames();
  if (dir === "career") return careerNames();
  if (dir === "contact") return contactNames();
  if (dir === "about") return "about";
  return "about\ncareer\nprojects\ncontact";
}

function resolvePath(raw: string, cwd: Dir): Target | null {
  const text = raw.trim();
  if (!text) return null;

  let dir = cwd;
  let path = text;
  if (path === "~") return { kind: "dir", dir: "home" };
  if (path.startsWith("~/")) {
    dir = "home";
    path = path.slice(2);
  }

  const rooted = text.startsWith(".") || text.startsWith("~") || text.includes("/");
  const parts = path.split("/").filter((part) => part.length > 0);
  if (!parts.length) return { kind: "dir", dir };

  if (!rooted && parts.length === 1) {
    const name = parts[0].toLowerCase();
    if (name === ".") return { kind: "dir", dir: cwd };
    if (name === "..") return { kind: "dir", dir: parentOf() };
    const named = namedDir(name);
    if (named) return { kind: "dir", dir: named };
    return null;
  }

  for (let i = 0; i < parts.length; i++) {
    const name = parts[i].toLowerCase();
    const last = i === parts.length - 1;
    if (name === ".") continue;
    if (name === "..") {
      dir = parentOf();
      continue;
    }
    if (name === "about" && (dir === "home" || dir === "about")) {
      if (last && dir === "about") return { kind: "file" };
      dir = "about";
      continue;
    }
    const named = namedDir(name);
    if (named && dir === "home") {
      dir = named;
      continue;
    }
    return null;
  }
  return { kind: "dir", dir };
}

function go(id: string) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce) {
    scrollTo(id);
    return;
  }
  const bar = document.getElementById("navbar-container");
  const element = document.getElementById(id);
  if (!element) return;
  const y = element.getBoundingClientRect().top + window.scrollY - (bar?.offsetHeight ?? 0);
  window.scrollTo({ top: Math.max(0, y), behavior: "auto" });
}

function run(raw: string, cwd: Dir): { output: string[]; cwd: Dir; clear?: boolean } {
  const trimmed = raw.trim();
  if (!trimmed) return { output: [], cwd };
  const [command, ...rest] = trimmed.split(/\s+/);
  const cmd = command.toLowerCase();
  const arg = rest.join(" ");

  if (cmd === "help") return { output: [HELP], cwd };
  if (cmd === "clear") return { output: [], cwd, clear: true };
  if (cmd === "whoami") return { output: ["chloe"], cwd };

  if (cmd === "cd") {
    if (!arg) return { output: ["cd: missing directory"], cwd };
    const target = resolvePath(arg, cwd);
    if (!target || target.kind === "file") {
      return { output: [`cd: no such directory: ${arg}`], cwd };
    }
    go(PLACES[target.dir].id);
    return { output: [], cwd: target.dir };
  }

  if (cmd === "ls") {
    const target = arg ? resolvePath(arg, cwd) : { kind: "dir" as const, dir: cwd };
    if (!target || target.kind === "file") {
      return { output: [target ? "about" : `ls: no such directory: ${arg}`], cwd };
    }
    return { output: [listDir(target.dir)], cwd };
  }

  if (cmd === "cat") {
    if (!arg) return { output: ["cat: missing file"], cwd };
    const target = resolvePath(arg, cwd);
    const aboutFile =
      arg.trim().toLowerCase() === "about" ||
      target?.kind === "file" ||
      (target?.kind === "dir" && target.dir === "about" && arg.toLowerCase().includes("about"));
    if (aboutFile) return { output: [ABOUT_PARAGRAPHS.join("\n\n")], cwd };
    if (target?.kind === "dir") return { output: [`cat: ${arg}: is a directory`], cwd };
    return { output: [`cat: ${arg}: no such file`], cwd };
  }

  return { output: [`${command}: command not found`], cwd };
}

function commonPrefix(options: string[]) {
  if (!options.length) return "";
  let end = options[0].length;
  for (const option of options.slice(1)) {
    let i = 0;
    const max = Math.min(end, option.length);
    while (i < max && options[0][i].toLowerCase() === option[i].toLowerCase()) i += 1;
    end = i;
  }
  return options[0].slice(0, end);
}

function pathOptions(token: string, cwd: Dir, files: boolean) {
  const slash = token.lastIndexOf("/");
  const base = slash === -1 ? "" : token.slice(0, slash + 1);
  const partial = (slash === -1 ? token : token.slice(slash + 1)).toLowerCase();
  const rooted = token.startsWith(".") || token.startsWith("~") || token.includes("/");

  if (!rooted) {
    const names = files ? ["about"] : [".", "..", "~", ...DIRS];
    return names.filter((name) => name.startsWith(partial));
  }

  const folder = base === "~/" ? { kind: "dir" as const, dir: "home" as Dir } : resolvePath(base || ".", cwd);
  if (!folder || folder.kind !== "dir") return [];
  const names = files
    ? folder.dir === "home" || folder.dir === "about"
      ? ["about"]
      : []
    : [".", "..", ...childrenOf(folder.dir)];
  return names.filter((name) => name.startsWith(partial)).map((name) => base + name);
}

function complete(draft: string, cwd: Dir): { value: string; listed: string | null } {
  const trailing = /\s$/.test(draft);
  const tokens = draft.trim() ? draft.trim().split(/\s+/) : [];
  let command = "";
  let token = "";
  let prefix = "";

  if (!tokens.length) {
    command = "";
    token = "";
  } else if (!trailing && tokens.length === 1) {
    token = tokens[0];
  } else if (!trailing) {
    command = tokens[0].toLowerCase();
    token = tokens[tokens.length - 1];
    prefix = `${tokens.slice(0, -1).join(" ")} `;
  } else {
    command = tokens[0].toLowerCase();
    prefix = `${tokens.join(" ")} `;
  }

  let options: string[] = [];
  if (!command) options = COMMANDS.filter((name) => name.startsWith(token.toLowerCase()));
  else if (command === "cd" || command === "ls") options = pathOptions(token, cwd, false);
  else if (command === "cat") options = pathOptions(token, cwd, true);
  else return { value: draft, listed: null };

  if (!options.length) return { value: draft, listed: null };
  if (options.length === 1) return { value: `${prefix}${options[0]} `, listed: null };

  const shared = commonPrefix(options);
  if (shared.length > token.length) return { value: prefix + shared, listed: null };
  return { value: draft, listed: options.join("  ") };
}

export default function MatTerminal() {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(false);
  const [cwd, setCwd] = useState<Dir>("home");
  const [draft, setDraft] = useState("");
  const [lines, setLines] = useState<Line[]>([
    { id: 0, kind: "hint", prompt: "~", text: "type help" },
  ]);
  const nextId = useRef(1);
  const history = useRef<string[]>([]);
  const historyAt = useRef(-1);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [tap, setTap] = useState({ index: -1, id: 0 });
  const cwdRef = useRef(cwd);
  cwdRef.current = cwd;

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [lines, open]);

  const prompt = `chloe:${PLACES[cwd].prompt}$`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = draft;
    const result = run(typed, cwd);
    history.current = typed.trim() ? [...history.current, typed] : history.current;
    historyAt.current = -1;
    setDraft("");
    if (result.clear) {
      setLines([]);
      return;
    }
    const promptAt = PLACES[cwd].prompt;
    const next: Line[] = [];
    if (typed.trim()) {
      next.push({ id: nextId.current++, kind: "in", prompt: promptAt, text: typed });
    }
    result.output.forEach((text) => {
      next.push({ id: nextId.current++, kind: "out", prompt: promptAt, text });
    });
    setCwd(result.cwd);
    if (next.length) setLines((current) => [...current, ...next]);
  };

  const recall = (direction: -1 | 1) => {
    const items = history.current;
    if (!items.length) return;
    if (direction === 1 && (historyAt.current === -1 || historyAt.current >= items.length - 1)) {
      historyAt.current = -1;
      setDraft("");
      return;
    }
    const start = historyAt.current === -1 ? items.length : historyAt.current;
    const index = Math.min(items.length - 1, Math.max(0, start + direction));
    historyAt.current = index;
    setDraft(items[index]);
  };

  const playFinger = () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setTap((current) => ({
      index: current.id % FINGERS.length,
      id: current.id + 1,
    }));
  };

  const onTab = () => {
    const result = complete(draft, cwdRef.current);
    historyAt.current = -1;
    if (result.value !== draft) setDraft(result.value);
    if (result.listed) {
      setLines((current) => [
        ...current,
        { id: nextId.current++, kind: "hint", prompt: PLACES[cwdRef.current].prompt, text: result.listed! },
      ]);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label={open ? "Close terminal" : "Open terminal"}
        aria-expanded={open}
        aria-controls="site-terminal"
        onClick={() => setOpen((value) => !value)}
        onPointerEnter={() => setHint(true)}
        onPointerLeave={() => setHint(false)}
        onFocus={() => setHint(true)}
        onBlur={() => setHint(false)}
        className="absolute z-10 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-clay"
        style={{ left: "44.6%", top: "58%", width: "19.6%", height: "20.4%" }}
      />
      {FINGERS.map((finger, index) => (
        <span key={finger.src}>
          <span
            className="mat-finger-cover"
            style={{
              WebkitMaskImage: `url("${finger.src}")`,
              maskImage: `url("${finger.src}")`,
            }}
          />
          <span
            key={tap.index === index ? tap.id : finger.src}
            className="mat-finger"
            style={{
              transformOrigin: finger.origin,
              animation: tap.index === index ? "mat-finger-tap 220ms ease-out" : undefined,
            }}
          >
            <img src={finger.src} alt="" className="ink-print" />
            <span
              className="mat-finger-fill"
              style={{
                WebkitMaskImage: `url("${finger.src}")`,
                maskImage: `url("${finger.src}")`,
              }}
            />
          </span>
        </span>
      ))}
      {hint && !open ? (
        <span
          className="kitten-bubble z-20"
          role="status"
          style={{
            left: "54.4%",
            top: "56%",
            bottom: "auto",
            transform: "translate(-50%, -100%)",
            ["--tail-at" as string]: "50%",
          }}
        >
          Open the terminal
        </span>
      ) : null}
      {open ? (
        <div
          id="site-terminal"
          data-terminal
          role="dialog"
          aria-label="Terminal"
          className="fixed z-40 top-28 right-3 md:top-[4.5rem] md:right-5 flex h-56 w-[min(22rem,calc(100vw-1.5rem))] flex-col border border-line bg-paper/95 backdrop-blur-md"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-line px-3 py-2">
            <span className="font-mono text-[12px] text-mist">{PLACES[cwd].prompt}</span>
            <button
              type="button"
              aria-label="Close terminal"
              onClick={() => setOpen(false)}
              className="text-mist hover:text-ink leading-none px-1"
            >
              ×
            </button>
          </div>
          <div
            ref={logRef}
            className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pt-3 font-mono text-[12.5px] leading-relaxed"
          >
            {lines.map((line) =>
              line.kind === "in" ? (
                <p key={line.id} className="whitespace-pre-wrap break-words">
                  <span className="text-clay">{`chloe:${line.prompt}$ `}</span>
                  <span className="text-ink">{line.text}</span>
                </p>
              ) : (
                <p
                  key={line.id}
                  className={`mb-2 whitespace-pre-wrap break-words ${
                    line.kind === "hint" ? "text-mist" : "text-ink"
                  }`}
                >
                  {line.text}
                </p>
              ),
            )}
          </div>
          <form onSubmit={submit} className="shrink-0 px-3 py-2">
            <label className="flex items-baseline gap-2 font-mono text-[12.5px]">
              <span className="shrink-0 text-clay">{prompt}</span>
              <input
                ref={inputRef}
                value={draft}
                onChange={(event) => {
                  historyAt.current = -1;
                  setDraft(event.target.value);
                }}
                onKeyDown={(event) => {
                  const typing =
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.altKey &&
                    (event.key.length === 1 || event.key === "Backspace" || event.key === "Enter");
                  if (typing) playFinger();
                  if (event.key === "ArrowUp") {
                    event.preventDefault();
                    recall(-1);
                  } else if (event.key === "ArrowDown") {
                    event.preventDefault();
                    recall(1);
                  } else if (event.key === "Tab") {
                    event.preventDefault();
                    onTab();
                  }
                }}
                aria-label="Terminal command"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-ink outline-none caret-clay"
              />
            </label>
          </form>
        </div>
      ) : null}
    </>
  );
}
