import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { AppSidebar } from "@/polymet/components/app-sidebar";
import { AppHeader } from "@/polymet/components/app-header";
import { PendingAccessState } from "@/polymet/components/pending-access-state";
import { useWorkspace } from "@/polymet/lib/workspace-store";

export function AppShell({ children }: { children: ReactNode }) {
  const { access } = useWorkspace();
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0 bg-[hsl(30_20%_99%)] dark:bg-background">
        <AppHeader />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          {access === "pending" ? <PendingAccessState /> : children}
        </main>
      </SidebarInset>
      <Toaster position="bottom-right" />
    </SidebarProvider>
  );
}
