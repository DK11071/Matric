import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader sections={false} />
      <main className="wrap">{children}</main>
      <SiteFooter />
    </>
  );
}
