import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Loader2Icon } from "lucide-react";
import { initialiseSession, isInitialised, useStore } from "@/polymet/lib/workspace-store";
import { PendingAccessState } from "@/polymet/components/pending-access-state";

/**
 * Route guard for /app/*. SquadCot has no signup: an unauthenticated visitor is sent to the
 * Internflare sign-in page, and a signed-in visitor with no active membership sees the
 * pending-access screen instead of an empty workspace.
 */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, signedIn, access, error, workspaceId } = useStore();
  const location = useLocation();

  useEffect(() => {
    // The store starts empty; initialise once on mount if the app is opened directly on /app/*.
    if (!isInitialised()) void initialiseSession();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[hsl(30_20%_99%)]">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2Icon className="h-4 w-4 animate-spin" /> Loading your workspace…
        </div>
      </div>
    );
  }

  if (!signedIn) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  if (access === "pending" && !workspaceId) {
    // Signed in, but no active membership yet (invitation pending / access not provisioned).
    return (
      <div className="min-h-screen bg-[hsl(30_20%_99%)] px-4">
        <PendingAccessState />
      </div>
    );
  }

  if (error && !workspaceId) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-sm text-center">
          <h1 className="text-lg font-semibold">We couldn't load your workspace</h1>
          <p className="mt-1 text-sm text-muted-foreground">{error}</p>
          <button className="mt-4 rounded-md border px-3 py-1.5 text-sm font-medium" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
