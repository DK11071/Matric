"use server";

import { redirect } from "next/navigation";
import { AuthError, logIn, signUp } from "@/lib/auth";
import { databaseConfigured } from "@/lib/db";
import { checkEmail, PASSWORD_MAX, PASSWORD_MIN, safeReturnPath, text, type FormState } from "@/lib/forms";
import { notConnectedMessage } from "@/lib/integrations";
import { getPlan } from "@/lib/plans";

function authFailure(error: unknown, values: Record<string, string>): FormState {
  if (!(error instanceof AuthError)) throw error;
  return error.field ? { fields: { [error.field]: error.message }, values } : { error: error.message, values };
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const password = formData.get("password");
  const requested = getPlan(text(formData, "plan"));
  const plan = requested?.purchasable ? requested : getPlan("student")!;
  const values = { name, email, plan: plan.id };

  const fields: Record<string, string> = {};
  if (!name) fields.name = "Enter your name.";
  else if (name.length > 80) fields.name = "Keep your name under 80 characters.";
  const emailError = checkEmail(email);
  if (emailError) fields.email = emailError;
  if (typeof password !== "string" || password.length < PASSWORD_MIN) {
    fields.password = `Use at least ${PASSWORD_MIN} characters.`;
  } else if (password.length > PASSWORD_MAX) {
    fields.password = `Use no more than ${PASSWORD_MAX} characters.`;
  }
  if (Object.keys(fields).length > 0) return { fields, values };
  if (!databaseConfigured()) return { error: notConnectedMessage("auth"), values };

  try {
    await signUp({ name, email, password: password as string });
  } catch (error) {
    return authFailure(error, values);
  }
  // Paid plans continue to checkout from the account page.
  redirect(plan.paid ? `/account?checkout=${plan.id}` : "/dashboard");
}

export async function logInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = text(formData, "email").toLowerCase();
  const password = formData.get("password");
  const next = safeReturnPath(text(formData, "next"));
  const values = { email, next };

  const fields: Record<string, string> = {};
  const emailError = checkEmail(email);
  if (emailError) fields.email = emailError;
  if (typeof password !== "string" || !password) fields.password = "Enter your password.";
  if (Object.keys(fields).length > 0) return { fields, values };
  if (!databaseConfigured()) return { error: notConnectedMessage("auth"), values };

  try {
    await logIn({ email, password: password as string });
  } catch (error) {
    return authFailure(error, values);
  }
  redirect(next);
}
