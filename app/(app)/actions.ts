"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { AuthError, getAuthState, logOut, updateProfile } from "@/lib/auth";
import { deleteProject, renameProject } from "@/lib/selections";
import { text, type FormState } from "@/lib/forms";
import { notConnectedMessage } from "@/lib/integrations";

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = text(formData, "name");
  const values = { name };

  if (!name) return { fields: { name: "Enter your name." }, values };
  if (name.length > 80) return { fields: { name: "Keep your name under 80 characters." }, values };

  const state = await getAuthState();
  if (state.status === "not-connected") return { error: notConnectedMessage("auth"), values };
  if (state.status === "signed-out") redirect("/login?next=/account");

  try {
    await updateProfile({ name });
  } catch (error) {
    if (error instanceof AuthError) return { error: error.message, values };
    throw error;
  }
  return { values, saved: true };
}

export async function logOutAction(): Promise<void> {
  const state = await getAuthState();
  if (state.status === "signed-in") await logOut();
  redirect("/login");
}

export async function renameProjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = text(formData, "id");
  const title = text(formData, "title");
  const values = { title };
  if (!title) return { error: "Give the project a name.", values };
  if (title.length > 120) return { error: "Keep the name under 120 characters.", values };

  const state = await getAuthState();
  if (state.status === "not-connected") return { error: notConnectedMessage("auth"), values };
  if (state.status === "signed-out") redirect(`/login?next=/selections/${encodeURIComponent(id)}`);

  if (!(await renameProject(state.user, id, title))) return { error: "Project not found.", values };
  revalidatePath(`/selections/${id}`);
  return { values, saved: true };
}

export async function deleteProjectAction(formData: FormData): Promise<void> {
  const state = await getAuthState();
  if (state.status !== "signed-in") redirect("/login");
  await deleteProject(state.user, text(formData, "id"));
  redirect("/dashboard");
}
