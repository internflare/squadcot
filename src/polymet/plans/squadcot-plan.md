---
description: Full SquadCot frontend build
status: COMPLETED
created_at: "2026-10-13T23:16:53.354Z"
---
# SquadCot by internflare — full frontend

## User Request
Multi-tenant, permission-aware company workspace (sections 1–23): shell, dashboard, messaging w/ create-task-from-message, projects, tasks, submissions, reports, performance, team, onboarding, knowledge, handover, supervisor, calendar, settings, compensation (payouts disabled), notifications/search.

## Related Files
- src/polymet/lib/types.ts, permissions.ts, workspace-store.ts, dates.ts
- src/polymet/data/*.ts (workspace, projects, tasks, messages, reports, performance, knowledge, handover, payments, notifications)
- src/polymet/components/* shared + feature components
- src/polymet/layouts/app-shell.tsx
- src/polymet/pages/* (≈25 pages)
- src/polymet/prototypes/squadcot-app.tsx

## TODO List
- [x] Theme in index.css + brand tokens
- [x] Lib: types, permissions, store, dates
- [x] Data files (workspace, projects, tasks, messages, people, knowledge, misc)
- [x] Shared components (badges, avatar, page header, empty/denied states) — components/shared.tsx
- [x] Shell: sidebar, header (search, quick create, notifications, profile/role switcher, breadcrumbs, help) — layouts/app-shell.tsx
- [x] Create-task-from-message sheet (task-form-sheet.tsx) + task-views.tsx (table/board) + message-thread.tsx
- [x] Pages: overview, inbox, projects, project-form, project-detail, tasks, task-detail, reviews, calendar
- [x] Pages: team, member-profile, onboarding, setup, reports, report-form, performance (incl. /:memberId)
- [x] Pages: supervisor (+intern detail), knowledge (+documents/decisions), handover (+record), settings (14 sections), compensation, pending-access, 404
- [x] Prototype with nested layout route (prototypes/squadcot-app.tsx), App.tsx wired

## Important Notes
- Role switcher ("View as") in profile menu for demo; module store via useSyncExternalStore (no provider needed)
- Routes: /team (departments), /team/directory, /people/:memberId, /knowledge/:section, /settings/:section
- Payouts/wallet/escrow disabled with explicit label
- Sections 15–23 added by user: knowledge/onboarding, handover, supervisor, calendar, settings/integrations, compensation, search/notifications, MVP priorities
- Next file: src/polymet/components/shared.tsx (avatars, badges, PageHeader, EmptyState, PermissionDenied)
