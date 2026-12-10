import contact from "../data/contact";

const LINKS = [
  ["About", "#about"],
  ["Timeline", "#timeline"],
  ["Projects", "#projects"],
  ["Skills", "#skills"],
  ["Achievements", "#achievements"],
  ["Contact", "#contact"],
];

export default function Navbar() {
  return (
    <nav className="fixed left-0 top-0 z-50 w-full border-b border-white/10 bg-[#07070f]/60 backdrop-blur-lg">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2.5">
        <a href="#home" className="hidden font-display text-base font-bold text-white sm:block">
          Kushal Sri Rangam
        </a>
        <div className="flex flex-1 gap-4 overflow-x-auto whitespace-nowrap font-display text-sm font-medium [scrollbar-width:none] sm:justify-center sm:gap-6 [&::-webkit-scrollbar]:hidden">
          {LINKS.map(([label, href]) => (
            <a key={href} href={href} className="text-slate-300 transition hover:text-white">
              {label}
            </a>
          ))}
        </div>
        <a
          href={contact.resume}
          download
          className="shrink-0 rounded-full bg-cyan-400 px-4 py-1.5 font-display text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
        >
          Resume
        </a>
      </div>
    </nav>
  );
}
