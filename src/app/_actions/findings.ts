"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { parseGitHubPullUrl } from "@/lib/format";

const categories = new Set(["correctness","security","reliability","performance","architecture","other"]);
const impacts = new Set(["low","medium","high","critical"]);

function getOptionalInt(value: FormDataEntryValue | null) {
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function submitFinding(formData: FormData) {
  const { supabase, user } = await requireUser();
  const challengeId = String(formData.get("challenge_id") ?? "");
  const category = String(formData.get("category") ?? "");
  const impact = String(formData.get("impact") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const evidence = String(formData.get("evidence") ?? "").trim();
  const suggestedSolution = String(formData.get("suggested_solution") ?? "").trim() || null;
  const filePath = String(formData.get("file_path") ?? "").trim() || null;
  const repositoryWide = formData.get("repository_wide") === "on";
  const lineStart = getOptionalInt(formData.get("line_start"));
  const lineEnd = getOptionalInt(formData.get("line_end"));
  const patchRaw = String(formData.get("github_pr_url") ?? "").trim();
  const parsedPatch = patchRaw ? parseGitHubPullUrl(patchRaw) : null;

  if (!challengeId || !categories.has(category) || !impacts.has(impact)) throw new Error("Invalid finding metadata.");
  if (!title || !description || !evidence) throw new Error("Title, diagnosis and evidence are required.");
  if (title.length > 160 || description.length > 5000 || evidence.length > 5000) throw new Error("Finding content is too long.");
  if (!repositoryWide && !filePath) throw new Error("Provide a file path or mark the finding repository-wide.");
  if (patchRaw && !parsedPatch) throw new Error("Patch URL must be a GitHub pull request URL.");

  const { data: findingId, error } = await supabase.rpc("submit_finding", {
    p_challenge_id: challengeId,
    p_category: category,
    p_impact: impact,
    p_title: title,
    p_description: description,
    p_evidence: evidence,
    p_suggested_solution: suggestedSolution,
    p_file_path: filePath,
    p_line_start: lineStart,
    p_line_end: lineEnd,
    p_repository_wide: repositoryWide,
    p_patch_url: parsedPatch?.url ?? null,
    p_patch_number: parsedPatch?.number ?? null,
  });
  if (error) throw error;

  await supabase.from("product_events").insert({ user_id: user.id, event_name: "FINDING_SUBMITTED", entity_type: "finding", entity_id: findingId });
  revalidatePath(`/challenge/${challengeId}`);
  redirect(`/finding/${findingId}`);
}

export async function transitionFinding(formData: FormData) {
  const { supabase, user } = await requireUser();
  const findingId = String(formData.get("finding_id") ?? "");
  const challengeId = String(formData.get("challenge_id") ?? "");
  const action = String(formData.get("action") ?? "");
  const note = String(formData.get("note") ?? "").trim() || null;
  const duplicateOf = String(formData.get("duplicate_of") ?? "").trim() || null;

  const { error } = await supabase.rpc("apply_finding_transition", {
    p_finding_id: findingId,
    p_action: action,
    p_note: note,
    p_duplicate_of: duplicateOf,
  });
  if (error) throw error;

  const eventName: Record<string,string> = {
    confirm: "FINDING_CONFIRMED", reject: "FINDING_REJECTED", fixed: "FINDING_FIXED",
  };
  if (eventName[action]) await supabase.from("product_events").insert({ user_id: user.id, event_name: eventName[action], entity_type: "finding", entity_id: findingId });
  revalidatePath(`/finding/${findingId}`);
  if (challengeId) revalidatePath(`/challenge/${challengeId}`);
}
