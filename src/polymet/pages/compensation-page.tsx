import { useState } from "react";
import { toast } from "sonner";
import { BanknoteIcon, BriefcaseIcon, CreditCardIcon, FlaskConicalIcon, GraduationCapIcon, LockIcon, ReceiptIcon, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, MemberName, PageHeader, PermissionDenied, SectionCard, StateBadge } from "@/polymet/components/shared";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import { fmtDate } from "@/polymet/lib/dates";
import { paymentRecords } from "@/polymet/data/misc-data";
import type { PaymentRecord } from "@/polymet/lib/types";

const TYPES: Record<PaymentRecord["type"], { label: string; icon: LucideIcon; desc: string }> = {
  salary: { label: "Salary", icon: BriefcaseIcon, desc: "Employment pay processed by the company's payroll provider." },
  stipend: { label: "Stipend", icon: GraduationCapIcon, desc: "Internship stipend agreed in the engagement terms." },
  "paid-test-task": { label: "Paid test task", icon: FlaskConicalIcon, desc: "Recruitment test task payment recorded by internflareJobs." },
  subscription: { label: "Subscription", icon: CreditCardIcon, desc: "SquadCot plan billing for the company." },
  "platform-fee": { label: "Platform fee", icon: ReceiptIcon, desc: "Internflare placement or service fees." },
};

const money = (n: number, c: string) => new Intl.NumberFormat(undefined, { style: "currency", currency: c }).format(n);

export function CompensationPage() {
  const ws = useWorkspace();
  const [type, setType] = useState<"all" | PaymentRecord["type"]>("all");
  const [open, setOpen] = useState<PaymentRecord | null>(null);
  if (!ws.can("compensation.viewAll") && !ws.can("compensation.viewOwn")) return <PermissionDenied />;

  const all = ws.can("compensation.viewAll");
  const records = paymentRecords.filter((r) => (all ? true : r.memberId === ws.meId)).filter((r) => type === "all" || r.type === type).sort((a, b) => b.date.localeCompare(a.date));
  const availableTypes = (Object.keys(TYPES) as PaymentRecord["type"][]).filter((t) => all || !["subscription", "platform-fee"].includes(t));

  return (
    <div className="space-y-5">
      <PageHeader title="Compensation & payments" description={all ? "Records of salaries, stipends, paid test tasks and company billing. SquadCot records obligations — payments are processed by external providers." : "Your compensation terms and payment records."} />

      <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100" role="note">
        <LockIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="text-sm">
          <p className="font-semibold">Wallet, escrow and payouts are disabled</p>
          <p className="mt-0.5 opacity-90">Funding, holding funds and paying out through SquadCot will remain unavailable until provider, legal and compliance readiness is confirmed. No balances are held and SquadCot does not transfer money or guarantee payment.</p>
          <Button size="sm" variant="outline" className="mt-2 bg-background" disabled>Fund wallet — unavailable</Button>
        </div>
      </div>

      {!all && (
        <SectionCard title="Your terms">
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-muted-foreground">Engagement</dt><dd className="capitalize">{ws.me.engagement ?? "—"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">{ws.role === "intern" ? "Stipend" : "Pay"}</dt><dd>{ws.role === "intern" ? "£900 / month" : ws.role === "collaborator" ? "Per invoice (contract)" : "Per employment contract"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Processed by</dt><dd>Company payroll (external)</dd></div>
          </dl>
        </SectionCard>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {availableTypes.map((t) => { const T = TYPES[t]; return (
          <button key={t} onClick={() => setType(type === t ? "all" : t)} className={`rounded-lg border bg-card p-3 text-left transition hover:border-primary/40 ${type === t ? "border-primary" : ""}`} aria-pressed={type === t}>
            <T.icon className="h-4 w-4 text-brand-purple" /><p className="mt-2 text-sm font-medium">{T.label}</p><p className="text-xs text-muted-foreground">{T.desc}</p>
          </button>
        ); })}
      </div>

      <Tabs value={type} onValueChange={(v) => setType(v as typeof type)}>
        <TabsList className="h-9 max-w-full justify-start overflow-x-auto"><TabsTrigger value="all">All records</TabsTrigger>{availableTypes.map((t) => <TabsTrigger key={t} value={t}>{TYPES[t].label}</TabsTrigger>)}</TabsList>
      </Tabs>

      {records.length === 0 ? <EmptyState icon={BanknoteIcon} title="No records" description="Payment records appear here once your company or internflareJobs records them." /> : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="min-w-[220px]">Description</TableHead><TableHead>Type</TableHead>{all && <TableHead>Member</TableHead>}<TableHead>Date</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {records.map((r) => (
                <TableRow key={r.id} className="cursor-pointer" onClick={() => setOpen(r)}>
                  <TableCell><button className="text-left text-sm font-medium hover:text-primary">{r.description}</button><p className="text-xs text-muted-foreground">{r.reference}</p></TableCell>
                  <TableCell className="text-sm">{TYPES[r.type].label}</TableCell>
                  {all && <TableCell>{r.memberId ? <MemberName id={r.memberId} /> : <span className="text-xs text-muted-foreground">Company</span>}</TableCell>}
                  <TableCell className="whitespace-nowrap text-sm">{fmtDate(r.date)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(r.amount, r.currency)}</TableCell>
                  <TableCell><StateBadge state={r.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full sm:max-w-md">
          {open && (
            <>
              <SheetHeader><SheetTitle>{open.description}</SheetTitle><SheetDescription>{TYPES[open.type].label} · {TYPES[open.type].desc}</SheetDescription></SheetHeader>
              <dl className="mt-6 space-y-3 text-sm">
                <div className="flex justify-between"><dt className="text-muted-foreground">Amount</dt><dd className="font-semibold tabular-nums">{money(open.amount, open.currency)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Status</dt><dd><StateBadge state={open.status} /></dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Date</dt><dd>{fmtDate(open.date)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Reference</dt><dd className="font-mono text-xs">{open.reference}</dd></div>
                <div className="flex justify-between"><dt className="text-muted-foreground">Processed via</dt><dd>{open.method}</dd></div>
              </dl>
              {open.status === "disputed" && <p className="mt-4 rounded-md bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">This record is under dispute with internflareJobs support. Updates appear here when the case is resolved.</p>}
              {open.status === "failed" && <p className="mt-4 rounded-md bg-red-50 p-3 text-xs text-red-900 dark:bg-red-950/40 dark:text-red-200">The external provider reported a failure. Contact your employer or Internflare support.</p>}
              <Button variant="outline" className="mt-6 w-full" disabled={open.status !== "paid"} onClick={() => toast.info("Receipt download is provided by the payment provider", { description: "Integration pending." })}>Download receipt</Button>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
