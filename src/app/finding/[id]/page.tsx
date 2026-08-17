import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { addComment } from "@/app/_actions/comments";
import { transitionFinding } from "@/app/_actions/findings";
import { StatusBadge } from "@/components/status-badge";
import { formatDate, shortSha } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function FindingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: finding, error } = await supabase.from("findings").select("*,reviewer:profiles(github_username,avatar_url),challenge:review_challenges(*,repository:repositories(*),creator:profiles(github_username))").eq("id", id).single();
  if (error || !finding) notFound();
  const { data: comments } = await supabase.from("comments").select("id,body,created_at,author:profiles(github_username)").eq("finding_id", id).order("created_at", { ascending: true });
  const { data: events } = await supabase.from("verification_events").select("id,event_type,metadata,created_at,actor:profiles!verification_events_actor_id_fkey(github_username)").eq("finding_id", id).order("created_at", { ascending: true });
  const { data: patches } = await supabase.from("patches").select("*").eq("finding_id", id).order("created_at", { ascending: true });
  const isOwner = user?.id === finding.challenge.creator_id;
  const isReviewer = user?.id === finding.reviewer_id;

  return (
    <div className="container" style={{ padding: "48px 0 80px", maxWidth: 960 }}>
      <Link href={`/challenge/${finding.challenge_id}`} className="muted">← Back to challenge</Link>
      <div className="row" style={{ marginTop: 20 }}><span className="kicker">{finding.impact} · {finding.category}</span><StatusBadge value={finding.verdict} />{finding.resolution ? <StatusBadge value={finding.resolution} /> : null}{finding.visibility === "restricted" ? <span className="help">Restricted disclosure</span> : null}</div>
      <h1 style={{ fontSize: 40, marginBottom: 8 }}>{finding.title}</h1>
      <div className="help">Found by <Link href={`/u/${finding.reviewer.github_username}`}>@{finding.reviewer.github_username}</Link> · {formatDate(finding.created_at)} · reviewed on <code>{shortSha(finding.challenge.target_sha)}</code></div>

      <section className="card stack" style={{ marginTop: 24 }}>
        <div><div className="kicker">Diagnosis</div><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}>{finding.description}</p></div>
        <div><div className="kicker">Evidence / verification</div><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}>{finding.evidence}</p></div>
        {finding.file_path ? <div><div className="kicker">Location</div><p><code>{finding.file_path}{finding.line_start ? `:${finding.line_start}${finding.line_end ? `-${finding.line_end}` : ""}` : ""}</code></p></div> : null}
        {finding.suggested_solution ? <div><div className="kicker">Suggested solution</div><p style={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}>{finding.suggested_solution}</p></div> : null}
        {patches?.length ? <div><div className="kicker">Patch</div>{patches.map((patch: any) => <p key={patch.id}><a href={patch.github_pr_url} target="_blank" rel="noreferrer">GitHub PR{patch.github_pr_number ? ` #${patch.github_pr_number}` : ""} ↗</a></p>)}</div> : null}
      </section>

      {(isOwner || isReviewer) ? <section className="card" style={{ marginTop: 20 }}><h2>Outcome</h2>
        {isOwner && finding.verdict === "pending" ? <div className="stack">
          <form action={transitionFinding}><input type="hidden" name="finding_id" value={id}/><input type="hidden" name="challenge_id" value={finding.challenge_id}/><input type="hidden" name="action" value="confirm"/><button className="btn btn-primary">Confirm finding</button></form>
          <form action={transitionFinding} className="row"><input type="hidden" name="finding_id" value={id}/><input type="hidden" name="challenge_id" value={finding.challenge_id}/><input type="hidden" name="action" value="reject"/><input className="input" style={{ flex: 1 }} name="note" required placeholder="Why is this finding rejected?"/><button className="btn btn-danger">Reject</button></form>
          <form action={transitionFinding} className="row"><input type="hidden" name="finding_id" value={id}/><input type="hidden" name="challenge_id" value={finding.challenge_id}/><input type="hidden" name="action" value="duplicate"/><input className="input" style={{ flex: 1 }} name="duplicate_of" required placeholder="Original finding UUID"/><button className="btn">Mark duplicate</button></form>
        </div> : null}
        {isReviewer && finding.verdict === "rejected" ? <form action={transitionFinding}><input type="hidden" name="finding_id" value={id}/><input type="hidden" name="challenge_id" value={finding.challenge_id}/><input type="hidden" name="action" value="dispute"/><input className="input" name="note" required placeholder="Why should this decision be reviewed?"/><button className="btn" style={{ marginTop: 10 }}>Dispute decision</button></form> : null}
        {isOwner && finding.verdict === "confirmed" && finding.resolution === "unresolved" ? <div className="row"><form action={transitionFinding}><input type="hidden" name="finding_id" value={id}/><input type="hidden" name="challenge_id" value={finding.challenge_id}/><input type="hidden" name="action" value="fixed"/><button className="btn btn-primary">Mark fixed</button></form><form action={transitionFinding}><input type="hidden" name="finding_id" value={id}/><input type="hidden" name="challenge_id" value={finding.challenge_id}/><input type="hidden" name="action" value="wont_fix"/><button className="btn">Won&apos;t fix</button></form></div> : null}
      </section> : null}

      <section style={{ marginTop: 32 }}><h2>Verification history</h2><div className="stack">{events?.map((event: any) => <div className="card" key={event.id}><div className="row" style={{ justifyContent: "space-between" }}><strong>{event.event_type}</strong><span className="muted">{formatDate(event.created_at)}</span></div><div className="help">by @{event.actor?.github_username ?? "system"}{event.metadata && Object.keys(event.metadata).length ? ` · ${JSON.stringify(event.metadata)}` : ""}</div></div>)}</div></section>

      <section style={{ marginTop: 32 }}><h2>Discussion</h2><div className="stack">{comments?.map((comment: any) => <div className="card" key={comment.id}><strong>@{comment.author.github_username}</strong><p style={{ whiteSpace: "pre-wrap" }}>{comment.body}</p><div className="help">{formatDate(comment.created_at)}</div></div>)}{!comments?.length ? <p className="muted">No comments yet.</p> : null}</div>{user ? <form action={addComment} className="stack" style={{ marginTop: 16 }}><input type="hidden" name="finding_id" value={id}/><textarea className="textarea" name="body" required placeholder="Add evidence, ask a question, or discuss the fix."/><button className="btn" type="submit">Add comment</button></form> : null}</section>
    </div>
  );
}
