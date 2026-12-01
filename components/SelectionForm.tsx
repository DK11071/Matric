"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BRIEF_MAX,
  BRIEF_MIN,
  DESIRED_PROPERTIES,
  DETAIL_FIELDS,
  DETAIL_KEYS,
  DETAIL_MAX,
  TITLE_MAX,
} from "@/lib/selection-input";

type Status = { error?: string; fields?: Record<string, string>; projectId?: string };

export function SelectionForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [status, setStatus] = useState<Status>({});
  const [briefLength, setBriefLength] = useState(0);
  const errorRef = useRef<HTMLDivElement>(null);

  // The message sits above a long form, so bring it into view when it appears.
  useEffect(() => {
    if (!status.error) return;
    errorRef.current?.scrollIntoView({ block: "center" });
    errorRef.current?.focus({ preventScroll: true });
  }, [status.error]);

  useEffect(() => {
    if (!pending) return;
    setElapsed(0);
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [pending]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const details = Object.fromEntries(DETAIL_KEYS.map((key) => [key, String(data.get(key) ?? "")]));
    setPending(true);
    setStatus({});

    try {
      const response = await fetch("/api/selections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: data.get("title"),
          brief: data.get("brief"),
          details,
          desiredProperties: data.getAll("desiredProperties"),
        }),
      });
      if (response.status === 401) {
        router.push("/login?next=/selections/new");
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus({
          error: body.error ?? "Something went wrong. Please try again.",
          fields: body.fields,
          projectId: body.id,
        });
        setPending(false);
        return;
      }
      router.push(`/selections/${body.id}`);
    } catch {
      setStatus({ error: "Couldn't reach Matric. Check your connection and try again." });
      setPending(false);
    }
  }

  const fieldError = (name: string) =>
    status.fields?.[name] ? <p className="field-error" id={`${name}-error`}>{status.fields[name]}</p> : null;
  const invalid = (name: string) => (status.fields?.[name] ? true : undefined);

  return (
    <form className="form" onSubmit={handleSubmit} noValidate aria-busy={pending}>
      {status.error && (
        <div className="form-error" role="alert" tabIndex={-1} ref={errorRef}>
          {status.error}
          {status.projectId && (
            <>
              {" "}
              <Link href={`/selections/${status.projectId}`}>Your brief was saved, and you can run it again from its page.</Link>
            </>
          )}
        </div>
      )}

      <fieldset className="workspace-fields" disabled={pending}>
        <div className="field">
          <label htmlFor="brief">Design brief</label>
          <p className="hint" id="brief-hint">
            Describe the part in plain language: what it does, the loads, where it&apos;s used, and what matters most.
            The fields below are optional.
          </p>
          <textarea
            id="brief"
            name="brief"
            className="input brief"
            minLength={BRIEF_MIN}
            maxLength={BRIEF_MAX}
            required
            onChange={(e) => setBriefLength(e.target.value.trim().length)}
            placeholder="I'm designing a road bicycle frame. It has to be stiff and as light as possible, survive years of cyclic loading, and stay affordable for a small workshop."
            aria-invalid={invalid("brief")}
            aria-describedby={status.fields?.brief ? "brief-hint brief-error" : "brief-hint"}
          />
          <p className="hint counter" aria-live="polite">
            {briefLength < BRIEF_MIN ? `${BRIEF_MIN - briefLength} more characters needed` : `${briefLength} / ${BRIEF_MAX}`}
          </p>
          {fieldError("brief")}
        </div>

        <details className="optional">
          <summary>Add engineering details (optional)</summary>
          <div className="detail-grid">
            {DETAIL_KEYS.map((key) => (
              <div className="field" key={key}>
                <label htmlFor={key}>{DETAIL_FIELDS[key].label}</label>
                <input
                  id={key}
                  name={key}
                  className="input"
                  maxLength={DETAIL_MAX}
                  placeholder={DETAIL_FIELDS[key].placeholder}
                  aria-invalid={invalid(key)}
                />
                {fieldError(key)}
              </div>
            ))}
          </div>
        </details>

        <fieldset className="field">
          <legend>Desired material properties</legend>
          <div className="checks">
            {Object.entries(DESIRED_PROPERTIES).map(([value, label]) => (
              <label className="check" key={value}>
                <input type="checkbox" name="desiredProperties" value={value} /> {label}
              </label>
            ))}
          </div>
          {fieldError("desiredProperties")}
        </fieldset>

        <div className="field">
          <label htmlFor="title">Project name (optional)</label>
          <input
            id="title"
            name="title"
            className="input"
            maxLength={TITLE_MAX}
            placeholder="Matric will suggest one"
            aria-invalid={invalid("title")}
          />
          {fieldError("title")}
        </div>
      </fieldset>

      {pending ? (
        <div className="running" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <div>
            <strong>Analysing your brief… {elapsed}s</strong>
            <p className="hint">
              Matric is framing the problem, deriving a performance index and shortlisting materials. This usually
              takes one to two minutes. Keep this page open.
            </p>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          <button className="btn" type="submit">Run analysis</button>
          <p className="hint">Results are saved to your projects automatically.</p>
        </div>
      )}
    </form>
  );
}
