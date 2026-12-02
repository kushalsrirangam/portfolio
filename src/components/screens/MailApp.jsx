import contact from "../../data/contact";

const SUBJECT = encodeURIComponent("Hello from your portfolio");

// The laptop: a mail app with a message from Kushal and ways to reply.
export default function MailApp() {
  return (
    <div className="flex h-full w-full bg-[#f5f6f8] text-slate-800">
      {/* Sidebar */}
      <aside className="hidden w-56 flex-col gap-1 border-r border-slate-200 bg-white p-4 sm:flex">
        <a href={`mailto:${contact.email}?subject=${SUBJECT}`}
          className="mb-4 rounded-xl bg-sky-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-sky-700">
          Compose
        </a>
        <div className="rounded-lg bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-800">Inbox <span className="float-right">1</span></div>
        <div className="px-3 py-2 text-sm text-slate-500">Starred</div>
        <div className="px-3 py-2 text-sm text-slate-500">Sent</div>
      </aside>

      {/* Message */}
      <div className="flex-1 overflow-y-auto px-5 pb-10 pt-16 sm:px-12 sm:pt-12">
        <article className="mx-auto max-w-3xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-10">
          <h1 className="font-display text-2xl font-bold sm:text-3xl">{"Thanks for visiting — let's connect"}</h1>
          <div className="mt-5 flex items-center gap-3 border-b border-slate-200 pb-5">
            <img src="/images/my.JPG" alt="" className="h-11 w-11 rounded-full object-cover" />
            <div className="text-sm">
              <div className="font-semibold">{contact.name}</div>
              <div className="text-slate-500">{contact.email}</div>
            </div>
          </div>
          <div className="mt-6 space-y-4 leading-relaxed text-slate-700">
            <p>Hi there,</p>
            <p>
              Thanks for stopping by my office. I'm an AI and data engineer who likes building things that
              work outside the notebook: multi-agent systems, computer vision on small devices, and data
              products people actually use.
            </p>
            <p>
              If you're hiring, want to collaborate, or just want to talk tech, I'd love to hear from you.
            </p>
            <p>— Kushal</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={`mailto:${contact.email}?subject=${SUBJECT}`}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700">Reply by email</a>
            <a href={contact.linkedin} target="_blank" rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">LinkedIn</a>
            <a href={contact.github} target="_blank" rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">GitHub</a>
          </div>
          <div className="mt-8 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100 text-xs font-bold text-rose-600">PDF</div>
            <div className="flex-1 text-sm">
              <div className="font-medium">Kushal_Sri_Rangam_Resume.pdf</div>
              <div className="text-slate-500">Attachment</div>
            </div>
            <a href={contact.resume} download className="rounded-lg px-3 py-1.5 text-sm font-semibold text-sky-700 hover:bg-sky-50">Download</a>
          </div>
        </article>
      </div>
    </div>
  );
}
