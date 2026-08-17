import { requireUser, getProfile } from "@/lib/auth";
import { listOwnedPublicRepos } from "@/lib/github";
import { createChallenge } from "@/app/_actions/challenges";

export const dynamic = "force-dynamic";

export default async function NewChallengePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { user } = await requireUser();
  const profile = await getProfile(user.id);
  const params = await searchParams;
  const repos = await listOwnedPublicRepos(profile.github_username);

  return (
    <div className="container" style={{ padding: "48px 0 80px", maxWidth: 820 }}>
      <div className="kicker">New Review Challenge</div>
      <h1>Share what you built.</h1>
      <p className="muted">MVP rule: public repositories personally owned by @{profile.github_username}. The challenge will freeze an exact commit SHA.</p>
      {params.error ? <div className="card" style={{ borderColor: "#fecaca", color: "#991b1b", margin: "20px 0" }}>{params.error}</div> : null}
      <form action={createChallenge} className="stack" style={{ marginTop: 28 }}>
        <div><label className="label" htmlFor="repository">Repository</label><select className="select" name="repository" id="repository" required defaultValue=""><option value="" disabled>Select a public repository</option>{repos.map((repo) => <option key={repo.id} value={repo.full_name}>{repo.full_name}{repo.language ? ` · ${repo.language}` : ""}</option>)}</select></div>
        <div><label className="label" htmlFor="title">Challenge title</label><input className="input" id="title" name="title" maxLength={120} required placeholder="Help me improve the first public version" /></div>
        <div><label className="label" htmlFor="context">Context</label><textarea className="textarea" id="context" name="context" maxLength={1800} required placeholder="What does the project do? What stage is it at? What would useful feedback look like?" /></div>
        <div className="grid-2">
          <div><label className="label" htmlFor="target_type">Review target</label><select className="select" id="target_type" name="target_type" defaultValue="commit"><option value="commit">Commit / branch / tag</option><option value="pull_request">Pull request</option></select></div>
          <div><label className="label" htmlFor="target_ref">Target reference</label><input className="input" id="target_ref" name="target_ref" required placeholder="main, 4f82c7a, or PR number" /><div className="help">The server resolves this to an immutable SHA at publication.</div></div>
        </div>
        <div className="grid-2">
          <div><label className="label" htmlFor="requested_focus">Requested focus <span className="muted">(optional)</span></label><select className="select" id="requested_focus" name="requested_focus" defaultValue=""><option value="">General review</option><option>Security</option><option>Architecture</option><option>Performance</option><option>Specific feature</option></select></div>
          <div><label className="label" htmlFor="ai_tools">AI tools <span className="muted">(optional)</span></label><input className="input" id="ai_tools" name="ai_tools" placeholder="Claude Code, Cursor" /><div className="help">Self-declared metadata only. Git4Vibes does not attempt AI-origin detection.</div></div>
        </div>
        <button className="btn btn-primary" type="submit">Publish Review Challenge</button>
      </form>
    </div>
  );
}
