import { createAuthClient } from "better-auth/react";
import { API_BASE_URL } from "@/lib/api-client";

// SquadCot has no signup of its own: it signs in against the shared Internflare accounts.
const authClient = createAuthClient({
  baseURL: API_BASE_URL,
  fetchOptions: { credentials: "include" },
});

export default authClient;
