import { useReducer } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowRightIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import authClient from "@/lib/auth-client";
import { initialiseSession, useStore } from "@/polymet/lib/workspace-store";
import { Logo } from "@/polymet/components/marketing-hero";

interface LoginState { email: string; password: string; error: string | null; submitting: boolean }
type LoginAction = { type: "patch"; patch: Partial<LoginState> };
const loginInitial: LoginState = { email: "", password: "", error: null, submitting: false };
function loginReducer(state: LoginState, action: LoginAction): LoginState {
  switch (action.type) {
    case "patch": return { ...state, ...action.patch };
  }
}

/**
 * SquadCot sign-in. Accounts are Internflare accounts — there is deliberately no signup here;
 * new members join a workspace through an employer invitation or by accepting an offer on
 * InternflareJobs. After sign-in the route guard decides between /app and /app/pending-access.
 */
export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signedIn, loading } = useStore();
  const returnTo = (location.state as { from?: string } | null)?.from;
  const [state, dispatch] = useReducer(loginReducer, loginInitial);
  const { email, password, error, submitting } = state;
  const setEmail = (value: string) => dispatch({ type: "patch", patch: { email: value } });
  const setPassword = (value: string) => dispatch({ type: "patch", patch: { password: value } });
  const setError = (value: string | null) => dispatch({ type: "patch", patch: { error: value } });
  const setSubmitting = (value: boolean) => dispatch({ type: "patch", patch: { submitting: value } });

  if (!loading && signedIn) {
    return <Navigate to={returnTo && returnTo.startsWith("/app") ? returnTo : "/app"} replace />;
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");
    setError(null);
    setSubmitting(true);
    try {
      const result = await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(result.error.message ?? "Email or password is incorrect.");
        return;
      }
      await initialiseSession();
      navigate(returnTo && returnTo.startsWith("/app") ? returnTo : "/app", { replace: true });
    } catch {
      setError("Unable to reach the authentication service. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="SquadCot home"><Logo /></Link>
          <Button variant="ghost" size="sm" asChild><Link to="/">Back to home</Link></Button>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          <Card className="shadow-sm">
            <CardContent className="p-6 sm:p-8">
              <h1 className="text-xl font-semibold tracking-tight">Sign in to SquadCot</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Use your Internflare account. SquadCot has no separate sign-up — your workspace access is granted by your employer.
              </p>
              <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="login-email">Work email</Label>
                  <Input id="login-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="login-password">Password</Label>
                  <Input id="login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
                {error && <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? <Loader2Icon className="h-4 w-4 animate-spin" /> : <ArrowRightIcon className="h-4 w-4" />}
                  Sign in
                </Button>
              </form>
              <p className="mt-5 text-center text-xs text-muted-foreground">
                Need an account? Create one on{" "}
                <a href="https://internflare.net" target="_blank" rel="noreferrer" className="font-medium text-foreground hover:underline">internflare.net</a>
                {" "}— hired candidates get SquadCot access automatically when they accept an offer.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
