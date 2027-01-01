import { NotFoundPage } from "@/polymet/pages/not-found-page";
import { Link, useParams } from "react-router-dom";
import { cn } from "@/lib/utils";
import { PageHeader, PermissionDenied } from "@/polymet/components/shared";
import {
  ArchivedSection, BillingSection, DefaultsSection, IntegrationsSection, MembersSection, NotificationsSection, OnboardingRulesSection,
  ProfileSection, ReportingSection, RetentionSection, RolesSection, SECTION_TITLES, SecuritySection, TemplatesSection, WorkflowSection,
} from "@/polymet/components/settings-sections";
import { useWorkspace } from "@/polymet/lib/workspace-store";
import type { Permission } from "@/polymet/lib/permissions";

type Key = keyof typeof SECTION_TITLES;

const SECTIONS: { key: Key; any?: Permission[]; render: () => JSX.Element }[] = [
  { key: "profile", any: ["workspace.settings"], render: () => <ProfileSection /> },
  { key: "members", any: ["workspace.settings", "members.invite"], render: () => <MembersSection /> },
  { key: "roles", any: ["workspace.settings"], render: () => <RolesSection /> },
  { key: "workflow", any: ["workspace.settings"], render: () => <WorkflowSection /> },
  { key: "defaults", any: ["workspace.settings"], render: () => <DefaultsSection /> },
  { key: "reporting", any: ["reports.configure"], render: () => <ReportingSection /> },
  { key: "templates", any: ["templates.manage"], render: () => <TemplatesSection /> },
  { key: "notifications", render: () => <NotificationsSection /> },
  { key: "onboarding-rules", any: ["workspace.settings", "onboarding.manage"], render: () => <OnboardingRulesSection /> },
  { key: "security", any: ["workspace.settings"], render: () => <SecuritySection /> },
  { key: "retention", any: ["workspace.settings"], render: () => <RetentionSection /> },
  { key: "integrations", any: ["workspace.settings"], render: () => <IntegrationsSection /> },
  { key: "billing", any: ["workspace.settings"], render: () => <BillingSection /> },
  { key: "archived", any: ["workspace.settings", "projects.manage"], render: () => <ArchivedSection /> },
];

export function SettingsPage() {
  const { section } = useParams();
  const ws = useWorkspace();
  const allowed = SECTIONS.filter((s) => !s.any || s.any.some((p) => ws.can(p)));
  const current = SECTIONS.find((s) => s.key === (section ?? allowed[0]?.key));
  const permitted = current && allowed.includes(current);
  if (section && !SECTIONS.some((s) => s.key === section)) return <NotFoundPage />;

  return (
    <div>
      <PageHeader title="Workspace settings" description={`${ws.workspace.company} · ${ws.workspace.name}`} />
      <div className="grid gap-5 lg:grid-cols-[220px_1fr] [&>*]:min-w-0">
        <nav aria-label="Settings sections" className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:flex-col lg:overflow-visible">
          {allowed.map((s) => (
            <Link key={s.key} to={`/app/settings/${s.key}`} className={cn("whitespace-nowrap rounded-md px-3 py-2 text-sm hover:bg-muted", current?.key === s.key && "bg-orange-50 font-medium text-orange-950 dark:bg-orange-950/30 dark:text-orange-100")} aria-current={current?.key === s.key ? "page" : undefined}>
              {SECTION_TITLES[s.key]}
            </Link>
          ))}
        </nav>
        <div className="min-w-0">{permitted ? current.render() : <PermissionDenied title="This setting is restricted" description="Only workspace administrators can change this section." />}</div>
      </div>
    </div>
  );
}
