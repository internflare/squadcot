import {
  BookOpenIcon, ClipboardCheckIcon, FileTextIcon, FolderKanbanIcon, GraduationCapIcon, HandshakeIcon,
  MessageSquareIcon, ShieldCheckIcon, UsersRoundIcon, BriefcaseIcon, EyeIcon,
} from "lucide-react";

export function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      <p className="mt-3 text-muted-foreground">{description}</p>
    </div>
  );
}

const FEATURES = [
  { icon: MessageSquareIcon, title: "Messages that become work", text: "Turn any message into a task in one click. The source conversation stays linked so context is never lost.", tint: "bg-primary/15 text-primary" },
  { icon: FolderKanbanIcon, title: "Projects & tasks", text: "Boards, lists, milestones and deadlines. Assign, track and keep every project moving.", tint: "bg-brand-purple/15 text-brand-purple" },
  { icon: ClipboardCheckIcon, title: "Versioned reviews", text: "Interns submit work, reviewers approve or request changes. Every version and piece of feedback is kept.", tint: "bg-primary/15 text-primary" },
  { icon: FileTextIcon, title: "Reports on a rhythm", text: "Daily or weekly reports with schedules, reminders and supervisor feedback in one place.", tint: "bg-brand-purple/15 text-brand-purple" },
  { icon: HandshakeIcon, title: "Clean handovers", text: "When someone moves on, their projects, decisions and context pass to the next person with a checklist.", tint: "bg-primary/15 text-primary" },
  { icon: BookOpenIcon, title: "Knowledge that stays", text: "Policies, guides and decisions live in a searchable base — kept even as people come and go.", tint: "bg-brand-purple/15 text-brand-purple" },
];

export function MarketingFeatures() {
  return (
    <section id="features" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow="Features" title="Everything a team of interns needs, in one place" description="Replace scattered chats, spreadsheets and documents with a single workspace that fits how internship teams actually work." />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="group rounded-2xl border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${f.tint}`}><f.icon className="h-5 w-5" /></span>
              <h3 className="mt-5 font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const AUDIENCE = [
  { icon: BriefcaseIcon, who: "Managers & owners", text: "Plan projects, approve proposed tasks, review submissions and see how the team is progressing." },
  { icon: GraduationCapIcon, who: "Interns", text: "See exactly what is expected, submit work, get clear feedback and build a record of your growth." },
  { icon: EyeIcon, who: "Supervisors", text: "Follow assigned interns, give feedback on reports and complete internship assessments." },
  { icon: UsersRoundIcon, who: "Employees", text: "Collaborate across teams, mentor interns and turn conversations into tracked work." },
  { icon: ShieldCheckIcon, who: "Collaborators", text: "Get scoped access to only the projects and conversations you've been invited into." },
];

export function MarketingAudience() {
  return (
    <section id="audience" className="scroll-mt-20 bg-muted/40 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow="Who it's for" title="One workspace, the right view for everyone" description="Access follows role. People see what they need — and nothing they shouldn't." />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {AUDIENCE.map((a, i) => (
            <div key={a.who} className={`rounded-2xl border bg-background p-6 ${i < 3 ? "lg:col-span-2" : "lg:col-span-3"}`}>
              <a.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 font-semibold">{a.who}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
