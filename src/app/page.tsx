import Link from "next/link";

export default function Home() {
  return (
    <div className="container" style={{ padding: "88px 0" }}>
      <section style={{ maxWidth: 820 }}>
        <div className="kicker">The community layer for vibe coding</div>
        <h1 style={{ fontSize: "clamp(44px,7vw,76px)", lineHeight: .98, margin: "16px 0 20px", letterSpacing: "-.045em" }}>
          Build with AI.<br />Improve with people.
        </h1>
        <p className="muted" style={{ fontSize: 20, lineHeight: 1.6, maxWidth: 720 }}>
          Share an AI-assisted project, get structured human findings, fix what matters, and build reviewer reputation from real outcomes — not likes.
        </p>
        <div className="row" style={{ marginTop: 28 }}>
          <Link href="/new" className="btn btn-primary">Submit a project</Link>
          <Link href="/explore" className="btn">Review projects</Link>
        </div>
      </section>

      <section className="grid-3" style={{ marginTop: 80 }}>
        <div className="card"><div className="kicker">1 · Publish</div><h2>Freeze the target</h2><p className="muted">Every challenge points to an immutable GitHub commit SHA, even when it starts from a pull request.</p></div>
        <div className="card"><div className="kicker">2 · Review</div><h2>Make a finding</h2><p className="muted">Locate the issue, explain why it matters, and show how somebody can verify it.</p></div>
        <div className="card"><div className="kicker">3 · Verify</div><h2>Record the outcome</h2><p className="muted">Confirmed, rejected, duplicate, fixed or disputed: the result becomes part of an inspectable history.</p></div>
      </section>

      <section className="grid-2" style={{ marginTop: 28 }}>
        <div className="card"><h2>For builders</h2><p className="muted">Get another pair of eyes on what you built and learn from concrete feedback without giving up the speed of AI-native development.</p></div>
        <div className="card"><h2>For reviewers</h2><p className="muted">Review real projects and build evidence of what you can actually find across technologies and problem types.</p></div>
      </section>
    </div>
  );
}
