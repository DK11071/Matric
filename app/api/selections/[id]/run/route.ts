import { NextResponse } from "next/server";
import { errorResponse, handleRouteError, userOrError } from "@/lib/api";
import { executeRun } from "@/lib/analysis/execute";
import { getProject } from "@/lib/selections";

export const maxDuration = 300;

/** Runs a saved brief again, e.g. after a failure. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await userOrError();
  if ("response" in auth) return auth.response;

  const { id } = await params;
  try {
    const project = await getProject(auth.user, id);
    if (!project) return errorResponse(404, "Project not found.");
    if (project.status === "running") return errorResponse(409, "This analysis is already running.");

    const outcome = await executeRun(auth.user, { ...project.input, title: project.title }, project.id);
    if (!outcome.ok) return errorResponse(outcome.status, outcome.error, { id: project.id });
    return NextResponse.json({ id: project.id });
  } catch (error) {
    return handleRouteError(error);
  }
}
