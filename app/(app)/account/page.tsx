import type { Metadata } from "next";
import { NotConnectedNotice } from "@/components/NotConnectedNotice";
import { PlanCard } from "@/components/PlanCard";
import { ProfileForm } from "@/components/ProfileForm";
import { ManageBillingButton, UpgradeButton } from "@/components/UpgradeButton";
import { UsageMeter } from "@/components/UsageMeter";
import { effectivePlan, hasPaidAccess, requireUser, type User } from "@/lib/auth";
import { getPlan, PLANS } from "@/lib/plans";
import { getUsage } from "@/lib/selections";
import { stripeConfigured } from "@/lib/stripe";

export const metadata: Metadata = { title: "Account settings" };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

function BillingStatus({ user }: { user: User }) {
  const plan = getPlan(user.plan);
  const until = user.currentPeriodEnd ? dateFormat.format(new Date(user.currentPeriodEnd)) : null;

  if (user.isDemo) {
    return (
      <p className="notice">
        <strong>Shared demo account.</strong> It shows the Team plan for demonstration, with no payment. Billing is turned
        off, and it&apos;s limited to a few analyses a day.
      </p>
    );
  }
  if (user.plan === "student") return null;

  switch (user.subscriptionStatus) {
    case "active":
    case "trialing":
      return user.cancelAtPeriodEnd ? (
        <p className="notice">
          Your {plan?.name} subscription is cancelled and ends{until ? ` on ${until}` : " at the end of this period"}.
          You keep {plan?.name} access until then.
        </p>
      ) : (
        <p className="notice">Your {plan?.name} subscription is active{until ? ` and renews on ${until}` : ""}.</p>
      );
    case "past_due":
      return (
        <p className="form-error" role="alert">
          Your last payment for {plan?.name} failed. Stripe will retry it, and you keep access for now. Update your payment
          method in Manage billing to avoid losing access.
        </p>
      );
    case "unpaid":
    case "incomplete":
    case "incomplete_expired":
    case "paused":
      return (
        <p className="form-error" role="alert">
          Your {plan?.name} subscription isn&apos;t paid, so your account is on the free Student allowance. Update your
          payment method in Manage billing to restore it.
        </p>
      );
    case "canceled":
      return (
        <p className="notice">
          Your {plan?.name} subscription has ended, so you&apos;re on the free Student plan. You can subscribe again at any
          time.
        </p>
      );
    default:
      return null;
  }
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const state = await requireUser("/account");
  const user = state.status === "signed-in" ? state.user : null;
  const usage = user ? await getUsage(user) : null;
  const current = user ? effectivePlan(user) : undefined;
  // Set after sign-up with a paid plan, so that plan is the highlighted next step.
  const chosen = getPlan((await searchParams).checkout);
  const billingReady = stripeConfigured();
  // An open (even unpaid) subscription is changed in the portal, never by a second checkout.
  const hasOpenSubscription =
    user && user.plan !== "student" && !["canceled", "incomplete_expired"].includes(user.subscriptionStatus);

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
          {current ? `Current plan: ${getPlan(current)?.name}${user && hasPaidAccess(user) ? " · paid access" : ""}` : "No plan loaded"}
        </p>
        {user && <BillingStatus user={user} />}
        {usage && <UsageMeter usage={usage} />}
        {user && !user.isDemo && user.hasBillingAccount && billingReady && (
          <div className="form-actions" style={{ margin: "16px 0 4px" }}>
            <ManageBillingButton />
            <p className="hint">Update your card, see invoices or cancel, in Stripe&apos;s secure portal.</p>
          </div>
        )}
        {user && !user.isDemo && !billingReady && <NotConnectedNotice integration="payments" />}

        <div className="tiers" style={{ marginTop: 16 }}>
          {PLANS.map((plan) => {
            let action: React.ReactNode = null;
            if (plan.id === current) {
              action = <p className="label" style={{ marginTop: 22 }}>Your current plan</p>;
            } else if (!plan.purchasable && plan.paid) {
              action = (
                <button className="btn ghost block" type="button" disabled>
                  {plan.cta}
                </button>
              );
            } else if (plan.paid && user && !user.isDemo && billingReady && !hasOpenSubscription) {
              const highlight = chosen ? chosen.id === plan.id : plan.featured;
              action = <UpgradeButton plan={plan.id} label={`Upgrade to ${plan.name}`} primary={highlight} />;
            }
            return <PlanCard key={plan.id} plan={plan} action={action} />;
          })}
        </div>
      </div>
    </>
  );
}
