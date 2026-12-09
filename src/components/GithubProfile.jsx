import { useEffect, useId, useState } from "react";
import "./GithubProfile.css";

async function read(url, signal) {
  const response = await fetch(url, { signal });
  if (response.status === 404) throw Error("GitHub user not found.");
  if ([403, 429].includes(response.status)) throw Error("GitHub rate limit reached. Please try again later.");
  if (!response.ok) throw Error("Unable to load GitHub data.");
  return response.json();
}

function contributions(count) {
  return count.toLocaleString("en-US") + (count === 1 ? " contribution" : " contributions");
}

function Dashboard({ login }) {
  const [data, setData] = useState({});
  const [attempt, setAttempt] = useState(0);
  const base = "https://api.github.com/users/" + encodeURIComponent(login);
  const profileUrl = "https://github.com/" + encodeURIComponent(login);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    const urls = { profile:base, repos:base + "/repos?sort=pushed&direction=desc&per_page=3",
      activity:"/api/contributions?login=" + encodeURIComponent(login) };
    for (const [key, url] of Object.entries(urls)) {
      read(url, signal).then(value => {
        if (!controller.signal.aborted) setData(old => ({ ...old, [key]:value }));
      }).catch(error => {
        if (!controller.signal.aborted) setData(old => ({ ...old, [key + "Error"]:
          error instanceof TypeError || signal.aborted ? "Check your connection and try again." : error.message }));
      });
    }
    return () => controller.abort();
  }, [base, login, attempt]);
  const { profile, repos, activity } = data;
  const days = activity?.days?.slice(-84) ?? [];
  return <div className="github-body">
    <div className="github-identity">
      {profile?.avatar_url && <img src={profile.avatar_url} alt="" width="52" height="52" />}
      <div><strong>{profile?.name || login}</strong>
        <a href={profileUrl} target="_blank" rel="noreferrer">@{login} ↗</a></div>
    </div>
    {profile ? <>
      {profile.bio && <p>{profile.bio}</p>}
      <dl className="github-counts">{[["Public repos",profile.public_repos],["Followers",profile.followers],["Following",profile.following]].map(([label,n]) =>
        <div key={label}><dt>{label}</dt><dd>{n.toLocaleString("en-US")}</dd></div>)}</dl>
    </> : <p role="status">{data.profileError || "Loading profile…"}</p>}
    <section><h3>Contribution activity</h3>
      {days.length ? <>
        <p>{contributions(days.reduce((sum, day) => sum + day.count, 0))} in the last {days.length} {days.length === 1 ? "day" : "days"}{activity.stale && " · Cached data"}</p>
        <div className="github-activity">{days.map(day => <span key={day.date} data-level={day.level}
          title={`${day.date} · ${contributions(day.count)}`} />)}</div>
      </> : <p role="status">{data.activityError || (activity ? "No contributions to show." : "Loading contributions…")}</p>}
    </section>
    <section><h3>Recently pushed repositories</h3>
      {repos?.length ? <ul>{repos.map(repo => <li key={repo.id}><a href={repo.html_url} target="_blank" rel="noreferrer">{repo.name} ↗</a>
        <small>{[repo.language, "★ " + repo.stargazers_count].filter(Boolean).join(" · ")}</small></li>)}</ul>
        : <p role="status">{data.reposError || (repos ? "No public repositories." : "Loading repositories…")}</p>}
    </section>
    {(data.profileError || data.reposError || data.activityError) && <button className="soft" onClick={() => {
      setData({}); setAttempt(n => n + 1);
    }}>Try again</button>}
  </div>;
}

export function GithubProfile({ login }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="profile-link" lang="en" aria-label={`Open GitHub dashboard for @${login}`}
      aria-haspopup="dialog" title="GitHub dashboard" popoverTarget={panelId}>
      <span aria-hidden="true">{login.slice(0, 1).toUpperCase()}</span>
    </button>
    <div id={panelId} popover="auto" role="dialog" lang="en" className="github-dialog" aria-labelledby="github-heading"
      onToggle={event => setOpen(event.currentTarget.matches(":popover-open"))}>
      <div><header><h2 id="github-heading">GitHub dashboard</h2>
        <button type="button" aria-label="Close dashboard" popoverTarget={panelId} popoverTargetAction="hide">×</button></header>
        {open && <Dashboard key={login} login={login} />}
      </div>
    </div>
  </>;
}
