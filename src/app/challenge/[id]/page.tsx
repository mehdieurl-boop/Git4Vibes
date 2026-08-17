import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { submitFinding } from "@/app/_actions/findings";
import { shortSha, formatDate } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { TrackEvent } from "@/components/track-event";
import { closeChallenge } from "@/app/_actions/challenges";

export const dynamic = "force-dynamic";

export default async function ChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: challenge, error } = await supabase.from("review_challenges").select("*,repository:repositories(*),creator:profiles(github_username,avatar_url)").eq("id", id).single();
  if (error || !challenge) notFound();
  const { data: findings } = await supabase.from("findings").select("id,title,category,impact,verdict,resolution,visibility,created_at,reviewer:profiles(github_username)").eq("challenge_id", id).order("created_at", { ascending: false });
  const isOwner = user?.id === challenge.creator_id;

  return (
    <div className="container" style={{ padding: "48px 0 80px" }}>
      {user ? <TrackEvent eventName="CHALLENGE_VIEWED" entityType="challenge" entityId={id} /> : null}
      <div className="row" style={{ justifyContent: "space-between" }}><div className="row"><StatusBadge value={challenge.status} /><span className="muted">by <Link href={`/u/${challenge.creator.github_username}`}>@{challenge.creator.github_username}</Link></span></div><div className="row"><span className="muted">{formatDate(challenge.created_at)}</span>{isOwner && challenge.status === "open" ? <form action={closeChallenge}><input type="hidden" name="challenge_id" value={id}/><button className="btn" type="submit">Close challenge</button></form> : null}</div></div>
      <h1 style={{ fontSize: 42, marginBottom: 8 }}>{challenge.title}</h1>
      <p className="muted" style={{ fontSize: 18, lineHeight: 1.6, maxWidth: 850 }}>{challenge.context}</p>
      <div className="card" style={{ marginTop: 22 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <div><strong>{challenge.repository.github_owner_login}/{challenge.repository.github_name}</strong><div className="help">Frozen target <code>{shortSha(challenge.target_sha)}</code>{challenge.pull_request_number ? ` · PR #${challenge.pull_request_number}` : ""}</div></div>
          <a className="btn" href={`${challenge.repository.github_url}/commit/${challenge.target_sha}`} target="_blank" rel="noreferrer">View snapshot on GitHub ↗</a>
        </div>
        {challenge.requested_focus ? <p className="help"><strong>Requested focus:</strong> {challenge.requested_focus}</p> : null}
        {challenge.ai_tools?.length ? <p className="help"><strong>AI tools:</strong> {challenge.ai_tools.join(", ")} (self-declared)</p> : null}
      </div>

      <div className="grid-2" style={{ marginTop: 28, alignItems: "start" }}>
        <section>
          <div className="row" style={{ justifyContent: "space-between" }}><h2>Findings · {findings?.length ?? 0}</h2></div>
          <div className="stack">
            {(findings ?? []).map((finding: any) => (
              <Link href={`/finding/${finding.id}`} key={finding.id} className="card" style={{ display: "block" }}>
                <div className="row"><span className="kicker">{finding.impact} · {finding.category}</span><StatusBadge value={finding.verdict} />{finding.resolution ? <StatusBadge value={finding.resolution} /> : null}</div>
                <h3>{finding.title}</h3><div className="help">@{finding.reviewer.github_username} · {formatDate(finding.created_at)}{finding.visibility === "restricted" ? " · restricted security disclosure" : ""}</div>
              </Link>
            ))}
            {!findings?.length ? <div className="card"><p className="muted">No visible findings yet.</p></div> : null}
          </div>
        </section>

        <aside className="card">
          <h2>Submit a finding</h2>
          {!user ? <p className="muted">Sign in with GitHub to review this project.</p> : isOwner ? <p className="muted">You cannot review your own challenge. Ask someone else to inspect it.</p> : challenge.status !== "open" ? <p className="muted">This challenge is closed.</p> : (
            <form action={submitFinding} className="stack">
              <input type="hidden" name="challenge_id" value={id} />
              <div className="grid-2"><div><label className="label">Category</label><select className="select" name="category" defaultValue="correctness"><option value="correctness">Correctness</option><option value="security">Security</option><option value="reliability">Reliability</option><option value="performance">Performance</option><option value="architecture">Architecture / Maintainability</option><option value="other">Other</option></select></div><div><label className="label">Impact</label><select className="select" name="impact" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div></div>
              <div><label className="label">Title</label><input className="input" name="title" required maxLength={160} placeholder="User can access another user's invoice" /></div>
              <div><label className="label">What did you find?</label><textarea className="textarea" name="description" required /></div>
              <div><label className="label">How can it be verified?</label><textarea className="textarea" name="evidence" required placeholder="Reproduction steps, test case, or reasoning." /></div>
              <div><label className="label">File path</label><input className="input" name="file_path" placeholder="src/app/api/invoices/[id]/route.ts" /></div>
              <div className="grid-2"><div><label className="label">Line start</label><input className="input" name="line_start" type="number" min="1" /></div><div><label className="label">Line end</label><input className="input" name="line_end" type="number" min="1" /></div></div>
              <label className="row"><input type="checkbox" name="repository_wide" /> Repository-wide finding</label>
              <div><label className="label">Suggested solution <span className="muted">(optional)</span></label><textarea className="textarea" name="suggested_solution" /></div>
              <div><label className="label">Patch PR <span className="muted">(optional)</span></label><input className="input" type="url" name="github_pr_url" placeholder="https://github.com/owner/repo/pull/42" /></div>
              <p className="help">Submitting a finding means you stand behind this diagnosis. Security findings are restricted by default.</p>
              <button className="btn btn-primary" type="submit">Submit finding</button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
