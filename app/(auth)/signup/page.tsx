import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/SignUpForm";
import { getPlan } from "@/lib/plans";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const { plan: planId } = await searchParams;
  const plan = getPlan(planId) ?? getPlan("student")!;

  return (
    <div className="auth">
      <h1>Create your account</h1>
      <p>
        {plan.paid
          ? `You'll set up payment for the ${plan.name} plan after creating your account.`
          : "Start with the free Student plan. You can upgrade at any time."}
      </p>
      <div className="panel">
        <SignUpForm plan={plan} />
      </div>
      <p className="switch">
        Already have an account? <Link href="/login">Log in</Link>
        <br />
        <Link href="/#pricing">Compare plans</Link>
      </p>
    </div>
  );
}
