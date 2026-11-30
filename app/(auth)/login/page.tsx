import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthState } from "@/lib/auth";
import { LogInForm } from "@/components/LogInForm";
import { safeReturnPath } from "@/lib/forms";

export const metadata: Metadata = { title: "Log in" };

export default async function LogInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if ((await getAuthState()).status === "signed-in") redirect(safeReturnPath(next ?? ""));

  return (
    <div className="auth">
      <h1>Log in</h1>
      <p>Pick up your material selections where you left off.</p>
      <div className="panel">
        <LogInForm next={safeReturnPath(next ?? "")} />
      </div>
      <p className="switch">
        New to Matric? <Link href="/signup">Create an account</Link>
      </p>
    </div>
  );
}
