export function shortSha(sha: string) { return sha.slice(0, 8); }

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(value));
}

export function parseRepoFullName(fullName: string) {
  const parts = fullName.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1]) throw new Error("Invalid GitHub repository");
  return { owner: parts[0], repo: parts[1] };
}

export function parseGitHubPullUrl(value: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.hostname !== "github.com") return null;
    const match = url.pathname.match(/^\/([^/]+)\/([^/]+)\/pull\/(\d+)\/?$/);
    if (!match) return null;
    return { owner: match[1], repo: match[2], number: Number(match[3]), url: url.toString() };
  } catch { return null; }
}
