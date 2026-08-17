import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const allowed = new Set(["CHALLENGE_VIEWED"]);

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await request.json().catch(() => null) as null | { eventName?: string; entityType?: string; entityId?: string };
  if (!body?.eventName || !allowed.has(body.eventName) || !body.entityType || !body.entityId) return NextResponse.json({ ok: false }, { status: 400 });
  await supabase.from("product_events").insert({ user_id: user.id, event_name: body.eventName, entity_type: body.entityType, entity_id: body.entityId });
  return NextResponse.json({ ok: true });
}
