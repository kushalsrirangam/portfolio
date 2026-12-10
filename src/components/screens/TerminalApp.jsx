import { useEffect, useRef, useState } from "react";
import contact from "../../data/contact";
import { closeScreen } from "../../office/screens";

const PROMPT = "kushal@office:~$";

// The terminal is the home of "About me". Other topics have their own
// place in the office, so asking for them points there instead of
// repeating the information.
const ELSEWHERE = {
  projects: "My projects live on the computer (the big monitor).",
  skills: "My tech stack is on the meeting-room TV.",
  experience: "My journey is on the Timeline section of the page.",
  awards: "My awards are on the Achievements section of the page.",
  contact: "There's a note with my contact details on the laptop.",
  resume: "My resume is attached to the note on the laptop.",
  education: "My M.S. is on the Timeline section of the page.",
};

// Each command returns lines; a line is a string or [text, className].
const COMMANDS = {
  help: () => [
    "Commands:",
    ["  about        who I am", "text-slate-300"],
    ["  interests    what I like to work on", "text-slate-300"],
    ["  clear        clear the screen", "text-slate-300"],
    ["  exit         back to the office", "text-slate-300"],
  ],
  about: () => [
    [`${contact.name} — ${contact.title}`, "text-white font-semibold"],
    "I'm passionate about AI, ML, and building smart, user-focused solutions:",
    "systems that work outside the notebook and make a difference for the",
    "people who use them. Always exploring tech that makes a difference.",
  ],
  whoami: () => COMMANDS.about(),
  interests: () => [
    ["  • AI agents that investigate and explain, with a human in the loop", "text-slate-200"],
    ["  • Computer vision on small, real-world devices", "text-slate-200"],
    ["  • Retrieval-augmented answers grounded in real data", "text-slate-200"],
    ["  • Turning data into stories people can explore", "text-slate-200"],
  ],
  ls: () => [["about.txt  interests.md", "text-slate-300"]],
  sudo: () => [["Permission granted. You'll find my contact details on the laptop.", "text-emerald-300"]],
};
const SUGGESTIONS = ["help", "about", "interests"];

function run(input) {
  const [cmd] = input.trim().toLowerCase().split(/\s+/);
  if (!cmd) return [];
  if (COMMANDS[cmd]) return COMMANDS[cmd]();
  if (ELSEWHERE[cmd]) return [[ELSEWHERE[cmd], "text-amber-200"]];
  return [[`command not found: ${cmd}. Type help.`, "text-rose-300"]];
}

function Line({ line }) {
  if (typeof line === "string") return <div className="text-slate-300">{line || " "}</div>;
  if (Array.isArray(line)) return <div className={line[1]}>{line[0]}</div>;
  return (
    <div>
      <a href={line.href} target={line.download ? undefined : "_blank"} rel="noopener noreferrer"
        download={line.download || undefined} className="text-cyan-300 underline-offset-4 hover:underline">
        {line.text}
      </a>
    </div>
  );
}

// The side monitor: a terminal where visitors type commands.
export default function TerminalApp() {
  const [history, setHistory] = useState(() => [
    { out: [["Welcome to Kushal's terminal. Type help to see what you can do.", "text-emerald-300"]] },
  ]);
  const [input, setInput] = useState("");
  const [past, setPast] = useState([]);
  const [cursor, setCursor] = useState(-1);
  const inputRef = useRef();
  const endRef = useRef();

  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [history]);

  const submit = (text) => {
    const cmd = text.trim();
    setInput("");
    setCursor(-1);
    if (!cmd) return;
    setPast((p) => [cmd, ...p]);
    if (cmd.toLowerCase() === "clear") return setHistory([]);
    if (cmd.toLowerCase() === "exit") return closeScreen();
    setHistory((h) => [...h, { cmd, out: run(cmd) }]);
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") submit(input);
    else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.min(cursor + 1, past.length - 1);
      if (past[next] !== undefined) {
        setCursor(next);
        setInput(past[next]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = cursor - 1;
      setCursor(Math.max(next, -1));
      setInput(next >= 0 ? past[next] : "");
    } else if (e.key === "Tab") {
      e.preventDefault();
      const match = [...SUGGESTIONS, "clear", "exit"].find((c) => c.startsWith(input.trim().toLowerCase()));
      if (match && input.trim()) setInput(match);
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#1e1e2e] font-mono text-[13px] leading-relaxed sm:text-sm"
      onClick={() => inputRef.current?.focus()}>
      <div className="flex items-center gap-2 border-b border-black/40 bg-[#181825] px-4 py-2 text-xs text-slate-400">
        <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
        <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
        <span className="h-3 w-3 rounded-full bg-[#28c840]" />
        <span className="ml-3">kushal@office — terminal</span>
      </div>
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-8" aria-live="polite">
        {history.map((h, i) => (
          <div key={i} className="mb-3">
            {h.cmd !== undefined && (
              <div>
                <span className="text-emerald-400">{PROMPT}</span> <span className="text-white">{h.cmd}</span>
              </div>
            )}
            {h.out.map((line, j) => (
              <Line key={j} line={line} />
            ))}
          </div>
        ))}
        <div className="flex items-center gap-2">
          <label htmlFor="terminal-input" className="text-emerald-400">{PROMPT}</label>
          <input
            id="terminal-input"
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="flex-1 bg-transparent text-white caret-emerald-400 outline-none"
            aria-label="Type a command"
          />
        </div>
        <div ref={endRef} className="h-4" />
      </div>
      {/* Tap-friendly commands (useful on phones) */}
      <div className="flex flex-wrap gap-2 border-t border-black/40 bg-[#181825] px-4 py-3">
        {SUGGESTIONS.map((s) => (
          <button key={s} onClick={(e) => { e.stopPropagation(); submit(s); }}
            className="rounded border border-white/15 px-2.5 py-1 text-xs text-slate-300 hover:border-emerald-400 hover:text-emerald-300">
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
