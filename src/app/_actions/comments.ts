"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function addComment(formData: FormData) {
  const { supabase, user } = await requireUser();
  const findingId = String(formData.get("finding_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  if (!findingId || !body || body.length > 5000) throw new Error("Invalid comment.");
  const { error } = await supabase.from("comments").insert({ finding_id: findingId, author_id: user.id, body });
  if (error) throw error;
  revalidatePath(`/finding/${findingId}`);
}
