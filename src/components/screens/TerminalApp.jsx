import { useEffect, useRef, useState } from "react";
import projects from "../../data/projects";
import skills from "../../data/skills";
import milestones from "../../data/timeline";
import achievements from "../../data/achievements";
import contact from "../../data/contact";
import { closeScreen } from "../../three/screens";

const PROMPT = "kushal@office:~$";

// Each command returns lines; a line is a string or [text, className] or a
// link { text, href }.
const COMMANDS = {
  help: () => [
    "Commands:",
    ["  about        who I am", "text-slate-300"],
    ["  projects     what I've built   (project <number> for details)", "text-slate-300"],
    ["  skills       my tech stack", "text-slate-300"],
    ["  experience   my journey so far", "text-slate-300"],
    ["  awards       recognition and certifications", "text-slate-300"],
    ["  contact      how to reach me", "text-slate-300"],
    ["  resume       download my resume", "text-slate-300"],
    ["  clear        clear the screen      exit   back to the office", "text-slate-300"],
  ],
  about: () => [
    [`${contact.name} — ${contact.title}`, "text-white font-semibold"],
    contact.education,
    "I build AI systems that work in the real world: multi-agent incident",
    "response, computer vision on edge devices, RAG and data storytelling.",
    "Published at IEEE AIIoT 2025 and won the MIT RAISE Global AI Hackathon.",
  ],
  whoami: () => COMMANDS.about(),
  projects: () => [
    ...projects.map((p, i) => [`  [${i + 1}] ${p.title}  (${p.year})`, "text-slate-200"]),
    ["Type project <number> for details, e.g. project 1", "text-slate-500"],
  ],
  skills: () => {
    const byType = {};
    skills.forEach((s) => (byType[s.type] = [...(byType[s.type] || []), s.name]));
    return Object.entries(byType).map(([type, names]) => [`  ${type.padEnd(15)} ${names.join(", ")}`, "text-slate-200"]);
  },
  experience: () =>
    milestones.flatMap((m) => [
      [`  ${m.date.padEnd(9)} ${m.title}`, "text-white"],
      [`            ${m.org}`, "text-cyan-300"],
    ]),
  awards: () =>
    achievements.map((a) => [`  ${a.date.padEnd(11)} ${a.title}`, "text-amber-200"]),
  contact: () => [
    { text: `  email     ${contact.email}`, href: `mailto:${contact.email}` },
    { text: `  linkedin  ${contact.linkedin}`, href: contact.linkedin },
    { text: `  github    ${contact.github}`, href: contact.github },
  ],
  resume: () => [{ text: "  Download resume (PDF)", href: contact.resume, download: true }],
  ls: () => [["about.txt  projects/  skills.json  experience.log  awards/  contact.vcf  resume.pdf", "text-slate-300"]],
  sudo: () => [["Permission granted. Let's talk: type contact.", "text-emerald-300"]],
};
const SUGGESTIONS = ["help", "about", "projects", "skills", "experience", "awards", "contact", "resume"];

function run(input) {
  const [cmd, arg] = input.trim().toLowerCase().split(/\s+/);
  if (!cmd) return [];
  if (cmd === "project") {
    const p = projects[Number(arg) - 1];
    if (!p) return [[`project: try a number from 1 to ${projects.length}`, "text-rose-300"]];
    return [
      [p.title, "text-white font-semibold"],
      p.description,
      ...p.features.map((f) => [`  • ${f}`, "text-slate-300"]),
      [`  stack: ${p.tech.join(", ")}`, "text-cyan-300"],
      ...(p.github ? [{ text: `  code: ${p.github}`, href: p.github }] : []),
    ];
  }
  if (COMMANDS[cmd]) return COMMANDS[cmd](arg);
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
      const match = [...SUGGESTIONS, "project", "clear", "exit"].find((c) => c.startsWith(input.trim().toLowerCase()));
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
