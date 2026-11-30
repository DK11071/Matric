"use client";

import { useActionState } from "react";
import { logInAction } from "@/app/(auth)/actions";
import { Field } from "@/components/Field";
import type { FormState } from "@/lib/forms";

export function LogInForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(logInAction, {});
  const values = state.values ?? {};

  return (
    <form className="form" action={action} noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <Field
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={values.email}
        error={state.fields?.email}
      />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        error={state.fields?.password}
      />
      <button className="btn block" type="submit" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
