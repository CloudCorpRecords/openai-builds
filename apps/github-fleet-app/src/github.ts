// Public GitHub API access only. No token, no key, no auth header.
// Unauthenticated GitHub API calls are rate limited per IP, which is
// fine for a demo app and is called out in the README.
//
// GITHUB_API_BASE exists for tests: the fixture test points it at a
// local stub that replays recorded responses (see test-fixtures/).
// The default is the real public API and needs no key either way.

const API = process.env.GITHUB_API_BASE ?? "https://api.github.com";

export const DEFAULT_USERNAME = "CloudCorpRecords";

async function gh(path: string): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "github-fleet-app (MCP Apps example, public API, no key)",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status} for ${path}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

export type RepoSummary = {
  name: string;
  url: string;
  stars: number;
  forks: number;
  language: string | null;
  description: string | null;
};

export type ProfileSummary = {
  username: string;
  name: string | null;
  bio: string | null;
  avatarUrl: string;
  profileUrl: string;
  followers: number;
  following: number;
  publicRepos: number;
  accountCreatedAt: string;
};

export type Overview = ProfileSummary & {
  topRepos: RepoSummary[];
};

export type ActivityItem = {
  type: string;
  summary: string;
  repo: string;
  createdAt: string;
};

function mapRepo(r: any): RepoSummary {
  return {
    name: r.name,
    url: r.html_url,
    stars: r.stargazers_count ?? 0,
    forks: r.forks_count ?? 0,
    language: r.language ?? null,
    description: r.description ?? null,
  };
}

export async function getProfile(username: string): Promise<ProfileSummary> {
  const u = await gh(`/users/${encodeURIComponent(username)}`);
  return {
    username: u.login,
    name: u.name ?? null,
    bio: u.bio ?? null,
    avatarUrl: u.avatar_url,
    profileUrl: u.html_url,
    followers: u.followers ?? 0,
    following: u.following ?? 0,
    publicRepos: u.public_repos ?? 0,
    accountCreatedAt: u.created_at,
  };
}

export async function getTopRepos(
  username: string,
  limit = 5,
): Promise<RepoSummary[]> {
  const repos = await gh(
    `/users/${encodeURIComponent(username)}/repos?per_page=100&sort=updated`,
  );
  return (repos as any[])
    .map(mapRepo)
    .sort((a, b) => b.stars - a.stars)
    .slice(0, limit);
}

export async function getOverview(username: string): Promise<Overview> {
  const [profile, topRepos] = await Promise.all([
    getProfile(username),
    getTopRepos(username, 5),
  ]);
  return { ...profile, topRepos };
}

const EVENT_VERBS: Record<string, string> = {
  PushEvent: "pushed to",
  CreateEvent: "created something in",
  WatchEvent: "starred",
  ForkEvent: "forked",
  IssuesEvent: "worked on an issue in",
  IssueCommentEvent: "commented on an issue in",
  PullRequestEvent: "worked on a pull request in",
  ReleaseEvent: "published a release in",
  DeleteEvent: "deleted a ref in",
  MemberEvent: "changed members in",
};

export async function getRecentActivity(
  username: string,
  limit = 10,
): Promise<ActivityItem[]> {
  const events = await gh(
    `/users/${encodeURIComponent(username)}/events/public?per_page=30`,
  );
  return (events as any[]).slice(0, limit).map((e) => {
    const verb =
      EVENT_VERBS[e.type] ?? e.type.replace(/Event$/, "").toLowerCase();
    return {
      type: e.type,
      summary: `${verb} ${e.repo?.name ?? "a repository"}`,
      repo: e.repo?.name ?? "",
      createdAt: e.created_at,
    };
  });
}
