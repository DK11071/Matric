"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpAction } from "@/app/(auth)/actions";
import { Field } from "@/components/Field";
import { PASSWORD_MIN, type FormState } from "@/lib/forms";
import type { Plan } from "@/lib/plans";

export function SignUpForm({ plan }: { plan: Plan }) {
  const [state, action, pending] = useActionState<FormState, FormData>(signUpAction, {});
  const values = state.values ?? {};

  return (
    <form className="form" action={action} noValidate>
      <div className="chosen-plan">
        <span>
          Plan: <strong>{plan.name}</strong>
        </span>
        <span>
          ${plan.price} {plan.period}
        </span>
      </div>
      <input type="hidden" name="plan" value={plan.id} />
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <Field id="name" label="Name" autoComplete="name" required defaultValue={values.name} error={state.fields?.name} />
      <Field
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        defaultValue={values.email}
        error={state.fields?.email}
        hint={plan.id === "student" ? "The Student plan is meant for a school email. Matric doesn't verify it yet." : undefined}
      />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN}
        hint={`At least ${PASSWORD_MIN} characters.`}
        error={state.fields?.password}
      />
      <button className="btn block" type="submit" disabled={pending}>
        {pending ? "Creating account…" : plan.paid ? "Create account and continue" : "Create account"}
      </button>
      <p className="hint">
        By creating an account you agree to the <Link href="/terms">terms of service</Link> and{" "}
        <Link href="/privacy">privacy policy</Link>.
      </p>
    </form>
  );
}
