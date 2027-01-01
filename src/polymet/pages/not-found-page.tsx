import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeftIcon, BookOpenIcon, CompassIcon, FolderKanbanIcon, HomeIcon, InboxIcon, ListChecksIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const QUICK_LINKS = [
  { label: "Inbox & messages", href: "/app/inbox", icon: InboxIcon },
  { label: "My tasks", href: "/app/tasks", icon: ListChecksIcon },
  { label: "Projects", href: "/app/projects", icon: FolderKanbanIcon },
  { label: "Knowledge base", href: "/app/knowledge", icon: BookOpenIcon },
];

export function NotFoundPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const canGoBack = typeof window !== "undefined" && window.history.length > 1;

  return (
    <div className="flex min-h-[calc(100svh-10rem)] items-center justify-center px-2 py-10">
      <div className="w-full max-w-lg text-center">
        <div className="relative mx-auto mb-6 flex h-28 items-center justify-center sm:h-32">
          <span aria-hidden className="select-none bg-gradient-to-br from-primary via-brand-orange to-brand-purple bg-clip-text text-[5.5rem] font-bold leading-none tracking-tighter text-transparent sm:text-[7rem]">
            404
          </span>
          <span className="absolute -right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full border bg-background shadow-sm sm:right-6">
            <CompassIcon className="h-5 w-5 text-brand-purple" />
          </span>
        </div>

        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">We couldn't find that page</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          The link may be broken, the page may have moved, or it belongs to a workspace you don't have access to.
        </p>
        <p className="mx-auto mt-3 inline-block max-w-full truncate rounded-md border bg-muted/50 px-2.5 py-1 font-mono text-xs text-muted-foreground">
          {pathname}
        </p>

        <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
          {canGoBack && (
            <Button variant="outline" className="bg-background" onClick={() => navigate(-1)}>
              <ArrowLeftIcon className="h-4 w-4" />Go back
            </Button>
          )}
          <Button asChild>
            <Link to="/"><HomeIcon className="h-4 w-4" />Go to home</Link>
          </Button>
        </div>

        <div className="mt-10 border-t pt-6">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Or jump to</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {QUICK_LINKS.map(({ label, href, icon: Icon }) => (
              <li key={href}>
                <Link
                  to={href}
                  className="flex h-full flex-col items-center gap-1.5 rounded-lg border bg-card px-2 py-3 text-xs font-medium transition-colors hover:border-primary/40 hover:bg-accent"
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
