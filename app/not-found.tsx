import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader sections={false} />
      <main className="wrap">
        <div className="auth">
          <h1>Page not found</h1>
          <p>That page doesn&apos;t exist or has moved.</p>
          <Link className="btn" href="/">Back to Matric</Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
