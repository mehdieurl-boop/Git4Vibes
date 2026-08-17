export type GitHubRepo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  default_branch: string;
  language: string | null;
  owner: { login: string };
  private: boolean;
};

type GitHubCommit = { sha: string };
type GitHubPull = { number: number; html_url: string; head: { sha: string } };

function githubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "Git4Vibes-MVP",
  };
  if (process.env.GITHUB_API_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_API_TOKEN}`;
  return headers;
}

async function githubFetch<T>(path: string): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: githubHeaders(),
    next: { revalidate: 60 },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub API ${response.status}: ${body.slice(0, 240)}`);
  }
  return response.json() as Promise<T>;
}

export async function listOwnedPublicRepos(username: string) {
  const repos = await githubFetch<GitHubRepo[]>(`/users/${encodeURIComponent(username)}/repos?type=owner&sort=updated&per_page=100`);
  return repos.filter((repo) => !repo.private && repo.owner.login.toLowerCase() === username.toLowerCase());
}

export async function getPublicRepo(owner: string, repo: string) {
  return githubFetch<GitHubRepo>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
}

export async function resolveCommitSha(owner: string, repo: string, ref: string) {
  const commit = await githubFetch<GitHubCommit>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(ref)}`);
  return commit.sha;
}

export async function getPullRequest(owner: string, repo: string, number: number) {
  return githubFetch<GitHubPull>(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${number}`);
}
