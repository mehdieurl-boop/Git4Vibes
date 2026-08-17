"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { getProfile } from "@/lib/auth";
import { getPublicRepo, getPullRequest, resolveCommitSha } from "@/lib/github";
import { parseRepoFullName } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";

function fail(message: string): never {
  redirect(`/new?error=${encodeURIComponent(message)}`);
}

export async function createChallenge(formData: FormData) {
  const { supabase, user } = await requireUser();
  const profile = await getProfile(user.id);
  const repoFullName = String(formData.get("repository") ?? "");
  const title = String(formData.get("title") ?? "").trim();
  const context = String(formData.get("context") ?? "").trim();
  const targetType = String(formData.get("target_type") ?? "commit");
  const targetRef = String(formData.get("target_ref") ?? "").trim();
  const requestedFocus = String(formData.get("requested_focus") ?? "").trim() || null;
  const aiTools = String(formData.get("ai_tools") ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12);

  if (!repoFullName || !title || !context || !targetRef) fail("Repository, title, context and target are required.");
  if (title.length > 120 || context.length > 1800) fail("Title or context is too long.");
  if (!['commit','pull_request'].includes(targetType)) fail("Invalid target type.");

  const { owner, repo } = parseRepoFullName(repoFullName);
  if (owner.toLowerCase() !== String(profile.github_username).toLowerCase()) fail("MVP only allows public repositories personally owned by your GitHub account.");

  let ghRepo;
  try { ghRepo = await getPublicRepo(owner, repo); } catch { fail("GitHub repository could not be read."); }
  if (ghRepo.private || ghRepo.owner.login.toLowerCase() !== String(profile.github_username).toLowerCase()) fail("Repository ownership check failed.");

  let targetSha = "";
  let pullRequestNumber: number | null = null;
  try {
    if (targetType === "pull_request") {
      pullRequestNumber = Number(targetRef);
      if (!Number.isInteger(pullRequestNumber) || pullRequestNumber <= 0) fail("Pull request target must be a PR number.");
      const pull = await getPullRequest(owner, repo, pullRequestNumber);
      targetSha = pull.head.sha;
    } else {
      targetSha = await resolveCommitSha(owner, repo, targetRef);
    }
  } catch { fail("The requested commit or pull request could not be resolved on GitHub."); }

  const admin = createAdminClient();
  const { data: repoRow, error: repoError } = await admin.from("repositories").upsert({
    github_repo_id: ghRepo.id,
    github_owner_login: ghRepo.owner.login,
    github_name: ghRepo.name,
    github_url: ghRepo.html_url,
    default_branch: ghRepo.default_branch,
    primary_language: ghRepo.language,
    created_by: user.id,
  }, { onConflict: "github_repo_id" }).select("id").single();
  if (repoError) fail(repoError.message);

  const technologyTags = [ghRepo.language].filter(Boolean);
  const { data: challenge, error } = await admin.from("review_challenges").insert({
    repository_id: repoRow.id,
    creator_id: user.id,
    target_type: targetType,
    target_sha: targetSha,
    pull_request_number: pullRequestNumber,
    title,
    context,
    requested_focus: requestedFocus,
    technology_tags: technologyTags,
    ai_tools: aiTools,
  }).select("id").single();
  if (error) fail(error.message);

  await supabase.from("product_events").insert({ user_id: user.id, event_name: "CHALLENGE_CREATED", entity_type: "challenge", entity_id: challenge.id });
  revalidatePath("/explore");
  redirect(`/challenge/${challenge.id}`);
}

export async function closeChallenge(formData: FormData) {
  const { supabase, user } = await requireUser();
  const challengeId = String(formData.get("challenge_id") ?? "");
  if (!challengeId) throw new Error("Challenge id is required.");
  const { data: challenge, error } = await supabase.from("review_challenges").select("id,creator_id,status").eq("id", challengeId).single();
  if (error || !challenge) throw new Error("Challenge not found.");
  if (challenge.creator_id !== user.id) throw new Error("Only the challenge owner can close it.");
  if (challenge.status === "closed") return;
  const admin = createAdminClient();
  const { error: updateError } = await admin.from("review_challenges").update({ status: "closed", closed_at: new Date().toISOString() }).eq("id", challengeId);
  if (updateError) throw updateError;
  await supabase.from("product_events").insert({ user_id: user.id, event_name: "CHALLENGE_CLOSED", entity_type: "challenge", entity_id: challengeId });
  revalidatePath(`/challenge/${challengeId}`);
  revalidatePath("/explore");
}
