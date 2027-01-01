import { Link } from "react-router-dom";
import { useState } from "react";
import { ArrowRightIcon, CheckCircle2Icon, MenuIcon, MessageSquareIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const NAV = [
  { label: "Features", href: "#features" },
  { label: "Who it's for", href: "#audience" },
  { label: "Internflare", href: "#internflare" },
  { label: "How it works", href: "#how" },
];

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">S</span>
      SquadCot
    </span>
  );
}

export function MarketingNav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="SquadCot home"><Logo /></Link>
        <nav className="hidden items-center gap-7 text-sm md:flex" aria-label="Primary">
          {NAV.map((n) => <a key={n.href} href={n.href} className="text-muted-foreground transition-colors hover:text-foreground">{n.label}</a>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" asChild><Link to="/app">Sign in</Link></Button>
          <Button asChild><Link to="/app">Open the app<ArrowRightIcon className="h-4 w-4" /></Link></Button>
        </div>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Toggle menu" onClick={() => setOpen((o) => !o)}>
          {open ? <XIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </Button>
      </div>
      {open && (
        <div className="border-t bg-background px-4 pb-4 pt-2 md:hidden">
          {NAV.map((n) => <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block py-2.5 text-sm font-medium">{n.label}</a>)}
          <Button className="mt-2 w-full" asChild><Link to="/app">Open the app</Link></Button>
        </div>
      )}
    </header>
  );
}

function ProductMockup() {
  const cols = [
    { name: "To do", tone: "bg-stone-400", cards: ["Draft onboarding email copy", "Audit empty states"] },
    { name: "In progress", tone: "bg-primary", cards: ["Add skeleton loading states", "Pricing page QA"] },
    { name: "In review", tone: "bg-brand-purple", cards: ["Dashboard filters v2"] },
  ];
  return (
    <div className="relative mx-auto mt-14 max-w-5xl">
      <div className="absolute -inset-x-6 -top-6 bottom-0 -z-10 rounded-[2rem] bg-gradient-to-b from-primary/15 via-brand-purple/10 to-transparent blur-2xl" />
      <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-primary/10">
        <div className="flex items-center gap-1.5 border-b bg-muted/50 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-3 hidden rounded-md bg-background px-3 py-0.5 text-[11px] text-muted-foreground sm:block">squadcot.app / atlas-web-app</span>
        </div>
        <div className="grid md:grid-cols-[1fr_280px]">
          <div className="grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
            {cols.map((c) => (
              <div key={c.name} className="rounded-xl bg-muted/50 p-2.5">
                <p className="mb-2 flex items-center gap-1.5 px-1 text-xs font-semibold"><span className={`h-2 w-2 rounded-full ${c.tone}`} />{c.name}</p>
                <div className="space-y-2">
                  {c.cards.map((t) => (
                    <div key={t} className="rounded-lg border bg-background p-2.5 text-left shadow-xs">
                      <p className="text-xs font-medium leading-snug">{t}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-secondary-foreground">ATL</span>
                        <span className="h-5 w-5 rounded-full bg-gradient-to-br from-primary to-brand-purple" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="hidden border-l p-4 text-left md:block">
            <p className="flex items-center gap-1.5 text-xs font-semibold"><MessageSquareIcon className="h-3.5 w-3.5 text-brand-purple" />#atlas-web-app</p>
            <div className="mt-3 space-y-3 text-xs">
              <div className="rounded-lg bg-muted/60 p-2.5"><p className="font-medium">Lena</p><p className="mt-0.5 text-muted-foreground">The dashboard flashes three spinners on load — could someone pick up skeleton states?</p>
                <p className="mt-2 inline-flex items-center gap-1 rounded-md bg-primary px-2 py-1 text-[10px] font-semibold text-primary-foreground">Create task from message</p></div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"><p className="flex items-center gap-1 font-medium"><CheckCircle2Icon className="h-3.5 w-3.5" />ATL-101 created</p><p className="mt-0.5 opacity-80">Linked to the original message</p></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MarketingHero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60rem_30rem_at_50%_-10%,hsl(var(--brand-orange)/0.14),transparent),radial-gradient(40rem_24rem_at_90%_10%,hsl(var(--brand-purple)/0.14),transparent)]" />
      <div className="mx-auto max-w-6xl px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24">
        <a href="#internflare" className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium shadow-xs transition-colors hover:border-primary/50">
          <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">NEW</span>
          Built for the Internflare community <ArrowRightIcon className="h-3 w-3" />
        </a>
        <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
          Where interns and teams <span className="bg-gradient-to-r from-primary to-brand-purple bg-clip-text text-transparent">get real work done</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
          SquadCot is the workspace for projects, tasks, messages, reports and reviews — so managers, supervisors and interns stay aligned from the first day to the final handover.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" asChild><Link to="/app">Open the app<ArrowRightIcon className="h-4 w-4" /></Link></Button>
          <Button size="lg" variant="outline" className="bg-background" asChild><a href="#how">See how it works</a></Button>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">Role-based access · Evidence-based reviews · Durable knowledge</p>
        <ProductMockup />
      </div>
    </section>
  );
}
