import Link from "next/link";

export function SiteFooter() {
  return (
    <footer>
      <div className="wrap">
        <span><strong>Matric</strong> — AI-powered materials selection</span>
        <nav className="footer-links" aria-label="Policies">
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/refunds">Refunds</Link>
          <Link href="/contact">Contact</Link>
        </nav>
        <span>© 2026 <strong>Drew Keyser</strong></span>
      </div>
    </footer>
  );
}
