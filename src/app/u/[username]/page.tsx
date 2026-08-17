import { notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("id,github_username,avatar_url,created_at").ilike("github_username", username).single();
  if (!profile) notFound();
  const { data: findings } = await supabase.from("findings").select("id,title,category,impact,verdict,resolution,created_at,challenge:review_challenges(repository:repositories(github_owner_login,github_name))").eq("reviewer_id", profile.id).order("created_at", { ascending: false });
  const visible = findings ?? [];
  const counts = (key: string) => visible.filter((f: any) => f.verdict === key).length;
  const confirmed = visible.filter((f: any) => f.verdict === "confirmed");
  const categories = [...new Set(confirmed.map((f: any) => f.category))].map((category) => ({ category, count: confirmed.filter((f: any) => f.category === category).length })).sort((a,b) => b.count-a.count);
  const repoKeys = new Set(visible.map((f: any) => `${f.challenge.repository.github_owner_login}/${f.challenge.repository.github_name}`));

  return (
    <div className="container" style={{ padding: "48px 0 80px", maxWidth: 960 }}>
      <div className="row">{profile.avatar_url ? <img src={profile.avatar_url} alt="" width={72} height={72} style={{ borderRadius: 999 }} /> : null}<div><div className="kicker">Reviewer profile</div><h1 style={{ margin: "6px 0" }}>@{profile.github_username}</h1><div className="muted">Evidence from visible real-world review outcomes.</div></div></div>
      <div className="grid-3" style={{ marginTop: 28 }}><div className="card"><div className="kicker">Findings</div><div style={{ fontSize: 34, fontWeight: 900 }}>{visible.length}</div><div className="help">across {repoKeys.size} repositories</div></div><div className="card"><div className="kicker">Confirmed</div><div style={{ fontSize: 34, fontWeight: 900 }}>{counts("confirmed")}</div></div><div className="card"><div className="kicker">Rejected / duplicate</div><div style={{ fontSize: 34, fontWeight: 900 }}>{counts("rejected")} / {counts("duplicate")}</div></div></div>
      <section className="card" style={{ marginTop: 20 }}><h2>Confirmed expertise</h2><div className="row">{categories.length ? categories.map(({category,count}) => <span key={category}><strong>{category}</strong> · {count}</span>) : <span className="muted">No confirmed visible findings yet.</span>}</div></section>
      <section style={{ marginTop: 32 }}><h2>Review history</h2><div className="stack">{visible.map((finding: any) => <Link className="card" href={`/finding/${finding.id}`} key={finding.id}><div className="row"><span className="kicker">{finding.impact} · {finding.category}</span><StatusBadge value={finding.verdict}/>{finding.resolution ? <StatusBadge value={finding.resolution}/> : null}</div><h3>{finding.title}</h3><div className="help">{finding.challenge.repository.github_owner_login}/{finding.challenge.repository.github_name} · {formatDate(finding.created_at)}</div></Link>)}</div></section>
    </div>
  );
}
