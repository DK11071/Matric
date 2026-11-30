"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BRIEF_MAX, BRIEF_MIN, PRIORITIES, PROCESSES, QUANTITIES, TITLE_MAX } from "@/lib/selection-input";

type Status = { error?: string; fields?: Record<string, string> };

export function SelectionForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<Status>({});
  const errorRef = useRef<HTMLParagraphElement>(null);

  // The message sits above a long form, so bring it into view when it appears.
  useEffect(() => {
    if (!status.error) return;
    errorRef.current?.scrollIntoView({ block: "center" });
    errorRef.current?.focus({ preventScroll: true });
  }, [status.error]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setStatus({});

    try {
      const response = await fetch("/api/selections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: data.get("title"),
          brief: data.get("brief"),
          priorities: data.getAll("priorities"),
          process: data.get("process"),
          quantity: data.get("quantity"),
        }),
      });
      if (response.status === 401) {
        router.push("/login?next=/selections/new");
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setStatus({ error: body.error ?? "Something went wrong. Please try again.", fields: body.fields });
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setStatus({ error: "Couldn't reach Matric. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  const fieldError = (name: string) =>
    status.fields?.[name] ? <p className="field-error" id={`${name}-error`}>{status.fields[name]}</p> : null;
  const invalid = (name: string) => (status.fields?.[name] ? true : undefined);

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      {status.error && (
        <p className="form-error" role="alert" tabIndex={-1} ref={errorRef}>
          {status.error}
        </p>
      )}

      <div className="field">
        <label htmlFor="title">Part name</label>
        <input
          id="title"
          name="title"
          className="input"
          maxLength={TITLE_MAX}
          placeholder="e.g. Bicycle frame"
          required
          aria-invalid={invalid("title")}
          aria-describedby={status.fields?.title ? "title-error" : undefined}
        />
        {fieldError("title")}
      </div>

      <div className="field">
        <label htmlFor="brief">What does the part have to do?</label>
        <p className="hint" id="brief-hint">
          Describe its job, the loads it carries, where it's used and anything it must not do.
        </p>
        <textarea
          id="brief"
          name="brief"
          className="input"
          minLength={BRIEF_MIN}
          maxLength={BRIEF_MAX}
          required
          placeholder="It has to be stiff and as light as possible, and I care about cost and fatigue life."
          aria-invalid={invalid("brief")}
          aria-describedby={status.fields?.brief ? "brief-hint brief-error" : "brief-hint"}
        />
        {fieldError("brief")}
      </div>

      <fieldset className="field">
        <legend>Priorities</legend>
        <div className="checks">
          {Object.entries(PRIORITIES).map(([value, label]) => (
            <label className="check" key={value}>
              <input type="checkbox" name="priorities" value={value} /> {label}
            </label>
          ))}
        </div>
        {fieldError("priorities")}
      </fieldset>

      <div className="row">
        <div className="field">
          <label htmlFor="process">Manufacturing process</label>
          <select id="process" name="process" className="input" defaultValue="any" aria-invalid={invalid("process")}>
            {Object.entries(PROCESSES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {fieldError("process")}
        </div>
        <div className="field">
          <label htmlFor="quantity">Production quantity</label>
          <select
            id="quantity"
            name="quantity"
            className="input"
            defaultValue="prototype"
            aria-invalid={invalid("quantity")}
          >
            {Object.entries(QUANTITIES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          {fieldError("quantity")}
        </div>
      </div>

      <div className="form-actions">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Running selection…" : "Run selection"}
        </button>
      </div>
    </form>
  );
}
