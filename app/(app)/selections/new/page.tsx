import type { Metadata } from "next";
import { NotConnectedNotice } from "@/components/NotConnectedNotice";
import { SelectionForm } from "@/components/SelectionForm";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New analysis" };

export default async function NewSelectionPage() {
  const state = await requireUser("/selections/new");

  return (
    <>
      <div className="page-head">
        <div>
          <h1>New materials analysis</h1>
          <p>
            Describe the part in plain language. Matric frames it with the Ashby method, derives a performance index and
            ranks four to six candidate materials.
          </p>
        </div>
      </div>

      {state.status !== "signed-in" && (
        <NotConnectedNotice integration="auth">You can fill in the brief, but it can&apos;t be run yet.</NotConnectedNotice>
      )}

      <div className="panel">
        <SelectionForm />
      </div>
    </>
  );
}
