import { BrowserRouter as Router, Routes, Route, Outlet } from "react-router-dom";
import { AppShell } from "@/polymet/layouts/app-shell";
import { OverviewPage } from "@/polymet/pages/overview-page";
import { InboxPage } from "@/polymet/pages/inbox-page";
import { ProjectsPage } from "@/polymet/pages/projects-page";
import { ProjectFormPage } from "@/polymet/pages/project-form-page";
import { ProjectDetailPage } from "@/polymet/pages/project-detail-page";
import { TasksPage } from "@/polymet/pages/tasks-page";
import { TaskDetailPage } from "@/polymet/pages/task-detail-page";
import { ReviewsPage } from "@/polymet/pages/reviews-page";
import { CalendarPage } from "@/polymet/pages/calendar-page";
import { TeamPage } from "@/polymet/pages/team-page";
import { MemberProfilePage } from "@/polymet/pages/member-profile-page";
import { OnboardingPage } from "@/polymet/pages/onboarding-page";
import { SetupPage } from "@/polymet/pages/setup-page";
import { ReportsPage } from "@/polymet/pages/reports-page";
import { ReportFormPage } from "@/polymet/pages/report-form-page";
import { PerformancePage } from "@/polymet/pages/performance-page";
import { SupervisorPage } from "@/polymet/pages/supervisor-page";
import { KnowledgePage } from "@/polymet/pages/knowledge-page";
import { HandoverPage } from "@/polymet/pages/handover-page";
import { SettingsPage } from "@/polymet/pages/settings-page";
import { CompensationPage } from "@/polymet/pages/compensation-page";
import { PendingAccessPage } from "@/polymet/pages/pending-access-page";
import { NotFoundPage } from "@/polymet/pages/not-found-page";
import { MarketingHomePage } from "@/polymet/pages/marketing-home-page";
import { LoginPage } from "@/polymet/pages/login-page";
import { RequireAuth } from "@/polymet/components/require-auth";

export default function SquadCotApp() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<MarketingHomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth><AppShell><Outlet /></AppShell></RequireAuth>}>
          <Route path="/app" element={<OverviewPage />} />
          <Route path="/app/inbox" element={<InboxPage />} />
          <Route path="/app/projects" element={<ProjectsPage />} />
          <Route path="/app/projects/new" element={<ProjectFormPage />} />
          <Route path="/app/projects/:projectId/edit" element={<ProjectFormPage />} />
          <Route path="/app/projects/:projectId" element={<ProjectDetailPage />} />
          <Route path="/app/tasks" element={<TasksPage />} />
          <Route path="/app/tasks/:taskId" element={<TaskDetailPage />} />
          <Route path="/app/reviews" element={<ReviewsPage />} />
          <Route path="/app/calendar" element={<CalendarPage />} />
          <Route path="/app/team" element={<TeamPage key="teams" />} />
          <Route path="/app/team/directory" element={<TeamPage key="directory" />} />
          <Route path="/app/people/:memberId" element={<MemberProfilePage />} />
          <Route path="/app/onboarding" element={<OnboardingPage />} />
          <Route path="/app/setup" element={<SetupPage />} />
          <Route path="/app/reports" element={<ReportsPage />} />
          <Route path="/app/reports/new" element={<ReportFormPage />} />
          <Route path="/app/performance" element={<PerformancePage />} />
          <Route path="/app/performance/:memberId" element={<PerformancePage />} />
          <Route path="/app/supervisor" element={<SupervisorPage />} />
          <Route path="/app/supervisor/interns/:memberId" element={<SupervisorPage />} />
          <Route path="/app/knowledge" element={<KnowledgePage />} />
          <Route path="/app/knowledge/:section" element={<KnowledgePage />} />
          <Route path="/app/handover" element={<HandoverPage />} />
          <Route path="/app/handover/:handoverId" element={<HandoverPage />} />
          <Route path="/app/settings" element={<SettingsPage />} />
          <Route path="/app/settings/:section" element={<SettingsPage />} />
          <Route path="/app/compensation" element={<CompensationPage />} />
          <Route path="/app/pending-access" element={<PendingAccessPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Router>
  );
}
