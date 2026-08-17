import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, shortSha } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const supabase = await createClient();
  const { data: challenges, error } = await supabase
    .from("review_challenges")
    .select("id,title,context,target_sha,status,requested_focus,technology_tags,created_at,repository:repositories(github_owner_login,github_name,github_url),creator:profiles(github_username,avatar_url),findings(count)")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;

  return (
    <div className="container" style={{ padding: "48px 0 80px" }}>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 28 }}>
        <div><div className="kicker">Open review challenges</div><h1 style={{ margin: "8px 0" }}>Explore projects</h1><p className="muted">Pick a real project, inspect the frozen GitHub snapshot, and submit a finding you can stand behind.</p></div>
        <Link href="/new" className="btn btn-primary">Submit a project</Link>
      </div>
      <div className="stack">
        {(challenges ?? []).map((challenge: any) => (
          <Link key={challenge.id} href={`/challenge/${challenge.id}`} className="card" style={{ display: "block" }}>
            <div className="row" style={{ justifyContent: "space-between" }}><div className="row"><StatusBadge value={challenge.status} />{challenge.requested_focus ? <span className="muted">Focus: {challenge.requested_focus}</span> : null}</div><span className="muted">{formatDate(challenge.created_at)}</span></div>
            <h2 style={{ marginBottom: 8 }}>{challenge.title}</h2>
            <p className="muted" style={{ marginTop: 0 }}>{challenge.context.length > 220 ? `${challenge.context.slice(0,220)}…` : challenge.context}</p>
            <div className="row muted" style={{ fontSize: 14 }}><span>{challenge.repository.github_owner_login}/{challenge.repository.github_name}</span><code>{shortSha(challenge.target_sha)}</code><span>{challenge.findings?.[0]?.count ?? 0} findings</span>{challenge.technology_tags?.map((t: string) => <span key={t}>{t}</span>)}</div>
          </Link>
        ))}
        {!challenges?.length ? <div className="card"><h2>No open challenges yet.</h2><p className="muted">The cold start is intentionally small: publish the first real project and review it with friends.</p></div> : null}
      </div>
    </div>
  );
}
