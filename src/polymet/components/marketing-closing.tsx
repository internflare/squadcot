import { Link } from "react-router-dom";
import { ArrowRightIcon, CheckIcon, LinkIcon, LifeBuoyIcon, UserCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/polymet/components/marketing-features";
import { Logo } from "@/polymet/components/marketing-hero";

const BRIDGE = [
  { icon: UserCheckIcon, title: "One Internflare identity", text: "Members sign in with their Internflare account, so access follows the engagement they were onboarded with." },
  { icon: LinkIcon, title: "From placement to workspace", text: "When an internship starts, the team's SquadCot workspace is ready — roles, projects and onboarding guides included." },
  { icon: LifeBuoyIcon, title: "Support from the source", text: "Need help? Reach the Internflare Help Centre right from the app." },
];

export function MarketingInternflare() {
  return (
    <section id="internflare" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Connected to Internflare</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">The workspace behind every Internflare internship</h2>
          <p className="mt-4 text-muted-foreground">Internflare connects talented people with companies. SquadCot is where that work actually happens day to day — the place interns and their teams plan, deliver, report and learn together.</p>
          <ul className="mt-8 space-y-5">
            {BRIDGE.map((b) => (
              <li key={b.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground"><b.icon className="h-5 w-5" /></span>
                <div><p className="font-semibold">{b.title}</p><p className="mt-0.5 text-sm text-muted-foreground">{b.text}</p></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative">
          <div aria-hidden className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-primary/20 to-brand-purple/20 blur-2xl" />
          <div className="rounded-2xl border bg-card p-6 shadow-xl sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-ink text-lg font-bold text-background">IF</span>
                <p className="text-xs font-semibold">Internflare</p><p className="text-[11px] text-muted-foreground">Talent & placements</p>
              </div>
              <div className="flex flex-1 items-center" aria-hidden><span className="h-px flex-1 bg-gradient-to-r from-brand-ink/30 to-primary" /><ArrowRightIcon className="h-4 w-4 text-primary" /></div>
              <div className="flex min-w-0 flex-col items-center gap-2 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-primary-foreground">S</span>
                <p className="text-xs font-semibold">SquadCot</p><p className="text-[11px] text-muted-foreground">Day-to-day work</p>
              </div>
            </div>
            <div className="mt-8 grid gap-2 text-sm">
              {["Onboard into your team's workspace", "Work on real projects with clear tasks", "Submit, review and grow with feedback", "Leave a durable record of your contribution"].map((s) => (
                <p key={s} className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2"><CheckIcon className="h-4 w-4 shrink-0 text-primary" />{s}</p>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { n: "1", title: "Set up your workspace", text: "Add your company, invite members and pick roles. Templates get projects started fast." },
  { n: "2", title: "Plan and deliver", text: "Create projects and tasks — or turn conversations into work. Interns submit, reviewers respond." },
  { n: "3", title: "Report and reflect", text: "Scheduled reports, feedback and goals build an honest record of progress." },
  { n: "4", title: "Hand over with confidence", text: "Projects, decisions and knowledge stay with the team when people move on." },
];

export function MarketingHow() {
  return (
    <section id="how" className="scroll-mt-20 bg-brand-brown/[0.04] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading eyebrow="How it works" title="From first day to final handover" description="A simple rhythm that keeps everyone clear on what's next." />
        <ol className="relative mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <li key={s.n} className="relative rounded-2xl border bg-background p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{s.n}</span>
              <h3 className="mt-4 font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function MarketingCta() {
  return (
    <section className="px-4 py-20 sm:px-6 sm:py-24">
      <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12 sm:py-20">
        <div aria-hidden className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-purple/40 blur-3xl" />
        <div aria-hidden className="absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-white/25 blur-3xl" />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Give your internship team a home that works</h2>
          <p className="mx-auto mt-4 max-w-xl text-primary-foreground/80">Sign in with your Internflare account and open the workspace your team has set up for you.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button size="lg" className="bg-brand-ink text-background hover:bg-brand-ink/90" asChild><Link to="/app">Open the app<ArrowRightIcon className="h-4 w-4" /></Link></Button>
            <Button size="lg" variant="outline" className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" asChild><Link to="/app/knowledge">Browse guides</Link></Button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <Logo className="text-foreground" />
        <p>A product of Internflare · © {new Date().getFullYear()} SquadCot</p>
        <nav className="flex gap-5" aria-label="Footer">
          <a href="#features" className="hover:text-foreground">Features</a>
          <a href="#internflare" className="hover:text-foreground">Internflare</a>
          <Link to="/app" className="hover:text-foreground">Open app</Link>
        </nav>
      </div>
    </footer>
  );
}
