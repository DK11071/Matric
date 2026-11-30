import { redirect } from "next/navigation";
import { NotConnectedError } from "@/lib/integrations";
import type { PlanId } from "@/lib/plans";

export type User = {
  id: string;
  email: string;
  name: string | null;
  plan: PlanId;
};

export type AuthState =
  | { status: "not-connected" }
  | { status: "signed-out" }
  | { status: "signed-in"; user: User };

/**
 * Reads the current session.
 *
 * Neon integration: replace the body with a real session lookup and return
 * "signed-out" or "signed-in". "not-connected" exists only so pages can say
 * plainly that accounts aren't set up; it never grants access to data.
 */
export async function getAuthState(): Promise<AuthState> {
  return { status: "not-connected" };
}

/**
 * For pages that need an account. Signed-out visitors are sent to log in;
 * pages must show no account data unless the state is "signed-in".
 */
export async function requireUser(returnTo: string): Promise<AuthState> {
  const state = await getAuthState();
  if (state.status === "signed-out") {
    redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  }
  return state;
}

export type SignUpInput = { name: string; email: string; password: string; plan: PlanId };
export type LogInInput = { email: string; password: string };
export type ProfileInput = { name: string; email: string };

// Neon integration: implement these against the auth provider.
export async function signUp(_input: SignUpInput): Promise<User> {
  throw new NotConnectedError("auth");
}

export async function logIn(_input: LogInInput): Promise<User> {
  throw new NotConnectedError("auth");
}

export async function logOut(): Promise<void> {
  throw new NotConnectedError("auth");
}

export async function updateProfile(_userId: string, _input: ProfileInput): Promise<User> {
  throw new NotConnectedError("auth");
}
