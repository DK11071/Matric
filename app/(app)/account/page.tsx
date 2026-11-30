import type { Metadata } from "next";
import { NotConnectedNotice } from "@/components/NotConnectedNotice";
import { PlanCard } from "@/components/PlanCard";
import { ProfileForm } from "@/components/ProfileForm";
import { UpgradeButton } from "@/components/UpgradeButton";
import { hasPaidAccess, requireUser } from "@/lib/auth";
import { getPlan, PLANS } from "@/lib/plans";

export const metadata: Metadata = { title: "Account settings" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const state = await requireUser("/account");
  const user = state.status === "signed-in" ? state.user : null;
  const current = user ? getPlan(user.plan) : undefined;
  // Set after sign-up with a paid plan, so that plan is the highlighted next step.
  const chosen = getPlan((await searchParams).checkout);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Account settings</h1>
          <p>Your profile, plan and billing.</p>
        </div>
      </div>

      {!user && (
        <NotConnectedNotice integration="auth">Your details will load here once you can log in.</NotConnectedNotice>
      )}

      <div className="panel">
        <h2>Profile</h2>
        <p className="label">Name and email used for your account</p>
        <ProfileForm name={user?.name ?? ""} email={user?.email ?? ""} />
      </div>

      <div className="panel">
        <h2>Plan and billing</h2>
        <p className="label">
          {current
            ? `Current plan: ${current.name}${user && hasPaidAccess(user) ? " · paid access" : ""}`
            : "No plan loaded"}
        </p>
        <div className="tiers" style={{ marginTop: 8 }}>
          {PLANS.map((plan) => {
            const isCurrent = plan.id === current?.id;
            let action: React.ReactNode = null;
            if (isCurrent) {
              action = <p className="label" style={{ marginTop: 22 }}>Your current plan</p>;
            } else if (plan.paid) {
              const highlight = chosen ? chosen.id === plan.id : plan.featured;
              const verb = user && hasPaidAccess(user) ? "Switch to" : "Upgrade to";
              action = <UpgradeButton plan={plan.id} label={`${verb} ${plan.name}`} primary={highlight} />;
            }
            return <PlanCard key={plan.id} plan={plan} action={action} />;
          })}
        </div>
      </div>
    </>
  );
}
