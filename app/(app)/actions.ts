"use server";

import { redirect } from "next/navigation";
import { getAuthState, logOut, updateProfile } from "@/lib/auth";
import { checkEmail, text, type FormState } from "@/lib/forms";
import { NotConnectedError, notConnectedMessage } from "@/lib/integrations";

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const values = { name, email };

  const fields: Record<string, string> = {};
  if (!name) fields.name = "Enter your name.";
  else if (name.length > 80) fields.name = "Keep your name under 80 characters.";
  const emailError = checkEmail(email);
  if (emailError) fields.email = emailError;
  if (Object.keys(fields).length > 0) return { fields, values };

  const state = await getAuthState();
  if (state.status === "not-connected") return { error: notConnectedMessage("auth"), values };
  if (state.status === "signed-out") redirect("/login?next=/account");

  try {
    await updateProfile(state.user.id, { name, email });
  } catch (error) {
    if (error instanceof NotConnectedError) return { error: error.userMessage, values };
    throw error;
  }
  return { values, saved: true };
}

export async function logOutAction(): Promise<void> {
  await logOut();
  redirect("/");
}
