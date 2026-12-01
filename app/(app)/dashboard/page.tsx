import type { Metadata } from "next";
import Link from "next/link";
import { NotConnectedNotice } from "@/components/NotConnectedNotice";
import { requireUser } from "@/lib/auth";
import { getPlan } from "@/lib/plans";
import type { SelectionStatus } from "@/lib/selection-input";
import { listSelections } from "@/lib/selections";

export const metadata: Metadata = { title: "Dashboard" };

const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

const STATUS_LABELS: Record<SelectionStatus, string> = {
  draft: "Draft",
  running: "Running",
  complete: "Complete",
  failed: "Failed",
};

export default async function DashboardPage() {
  const state = await requireUser("/dashboard");
  const user = state.status === "signed-in" ? state.user : null;
  const selections = user ? await listSelections(user) : [];
  const plan = user ? getPlan(user.plan) : undefined;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{user?.name ? `Welcome, ${user.name}` : "Dashboard"}</h1>
          <p>Your material selections and plan.</p>
        </div>
        <Link className="btn" href="/selections/new">New analysis</Link>
      </div>

      {!user && (
        <NotConnectedNotice integration="auth">
          Your saved selections and plan will appear here once you can log in.
        </NotConnectedNotice>
      )}

      <div className="panels">
        <div className="panel">
          <h2>Your projects</h2>
          <p className="label">Newest first</p>
          {selections.length === 0 ? (
            <div className="empty">
              <p>No projects yet. Describe a part to get your first ranked shortlist.</p>
              <Link className="btn ghost small" href="/selections/new">Start an analysis</Link>
            </div>
          ) : (
            <div>
              {selections.map((selection) => (
                <Link className="plan-line project-link" key={selection.id} href={`/selections/${selection.id}`}>
                  <span>{selection.title}</span>
                  <span className="label">
                    {STATUS_LABELS[selection.status]} · {dateFormat.format(new Date(selection.createdAt))}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="panel">
          <h2>Your plan</h2>
          <p className="label">{plan ? `${plan.name} · $${plan.price} ${plan.period}` : "Not logged in"}</p>
          {plan ? (
            <ul className="plain">
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          ) : (
            <p className="hint">Plan details show here when you&apos;re logged in.</p>
          )}
          <Link className="btn ghost small" href="/account">Manage plan</Link>
        </div>
      </div>
    </>
  );
}
