import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signInWithGitHub, signOut } from "@/app/auth/actions";

export async function SiteNav() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const username = user?.user_metadata?.user_name ?? user?.user_metadata?.preferred_username;

  return (
    <header style={{ borderBottom: "1px solid #e2e8f0", background: "rgba(255,255,255,.92)" }}>
      <div className="container row" style={{ minHeight: 64, justifyContent: "space-between" }}>
        <div className="row">
          <Link href="/" style={{ fontWeight: 900, fontSize: 20 }}>Git4Vibes</Link>
          <Link href="/explore" className="muted">Explore</Link>
        </div>
        <div className="row">
          {user ? (
            <>
              <Link href="/new" className="btn btn-primary">Submit a project</Link>
              {username ? <Link href={`/u/${username}`} className="muted">@{username}</Link> : null}
              <form action={signOut}><button className="btn" type="submit">Sign out</button></form>
            </>
          ) : (
            <form action={signInWithGitHub}><button className="btn btn-primary" type="submit">Continue with GitHub</button></form>
          )}
        </div>
      </div>
    </header>
  );
}
