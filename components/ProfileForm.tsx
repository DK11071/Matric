"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/app/(app)/actions";
import { Field } from "@/components/Field";
import type { FormState } from "@/lib/forms";

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfileAction, {});
  const values = state.values ?? { name, email };

  return (
    <form className="form" action={action} noValidate>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <div className="row">
        <Field id="name" label="Name" autoComplete="name" defaultValue={values.name} error={state.fields?.name} />
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          defaultValue={values.email}
          error={state.fields?.email}
        />
      </div>
      <div className="form-actions">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        {state.saved && <p className="form-success" role="status">Saved.</p>}
      </div>
    </form>
  );
}
