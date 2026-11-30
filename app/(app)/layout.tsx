import { AppNav } from "@/components/AppNav";
import { Logo } from "@/components/Logo";
import { SiteFooter } from "@/components/SiteFooter";
import { getAuthState } from "@/lib/auth";
import { logOutAction } from "./actions";

// Account pages depend on the visitor's session, so never prerender or cache them.
export const dynamic = "force-dynamic";

/** Shared frame for account pages. Each page checks access itself with requireUser. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const state = await getAuthState();

  return (
    <>
      <header>
        <div className="wrap bar app-bar">
          <Logo href="/dashboard" />
          <div className="bar-end">
            <AppNav />
            {state.status === "signed-in" && (
              <form action={logOutAction}>
                <button className="btn ghost small" type="submit">Log out</button>
              </form>
            )}
          </div>
        </div>
      </header>
      <main className="wrap app-main">{children}</main>
      <SiteFooter />
    </>
  );
}
