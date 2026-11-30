import Link from "next/link";
import { Logo } from "@/components/Logo";

/** Header for public pages: the landing page and the sign-up and log-in screens. */
export function SiteHeader({ sections = true }: { sections?: boolean }) {
  return (
    <header>
      <div className="wrap bar">
        <Logo />
        <div className="bar-end">
          {sections && (
            <nav className="nav-sections" aria-label="Page sections">
              <a href="/#about">Product</a>
              <a href="/#features">Features</a>
              <a href="/#pricing">Pricing</a>
            </nav>
          )}
          <div className="nav-actions">
            <Link href="/login">Log in</Link>
            <Link className="btn small" href="/signup">Sign up</Link>
          </div>
        </div>
      </div>
    </header>
  );
}
