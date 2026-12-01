"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { renameProjectAction } from "@/app/(app)/actions";
import type { FormState } from "@/lib/forms";

/** Saves the project's name. Analyses themselves are stored as soon as they finish. */
export function ProjectTitleForm({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(renameProjectAction, {});
  return (
    <form className="title-form no-print" action={action}>
      <input type="hidden" name="id" value={id} />
      <label className="label" htmlFor="project-title">Project name</label>
      <div className="title-row">
        <input id="project-title" name="title" className="input" defaultValue={state.values?.title ?? title} maxLength={120} required />
        <button className="btn ghost small" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save project"}
        </button>
      </div>
      {state.error && <p className="field-error" role="alert">{state.error}</p>}
      {state.saved && <p className="form-success" role="status">Saved to your projects.</p>}
    </form>
  );
}

export function PrintButton() {
  return (
    <button className="btn ghost small no-print" type="button" onClick={() => window.print()}>
      Print report
    </button>
  );
}

/** Re-runs a saved brief (failed runs and old drafts). */
export function RunAgainButton({ id, label = "Run analysis again" }: { id: string; label?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!pending) return;
    setElapsed(0);
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [pending]);

  async function run() {
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/selections/${id}/run`, { method: "POST" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) setError(body.error ?? "The analysis failed. Please try again.");
    } catch {
      setError("Couldn't reach Matric. Check your connection and try again.");
    }
    setPending(false);
    router.refresh();
  }

  return (
    <div className="no-print">
      {pending ? (
        <div className="running" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <div>
            <strong>Analysing your brief… {elapsed}s</strong>
            <p className="hint">This usually takes one to two minutes. Keep this page open.</p>
          </div>
        </div>
      ) : (
        <button className="btn" type="button" onClick={run}>{label}</button>
      )}
      {error && <p className="form-error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
    </div>
  );
}

/** While a run is in progress elsewhere (another tab), check back every few seconds. */
export function RefreshWhileRunning() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
