import process from 'node:process';

const cache = new Map();

export function parseContributions(html) {
  const counts = new Map();
  for (
      const match of html.matchAll(
          /<tool-tip\b([^>]*)>\s*(No|[\d,]+) contributions? on [^<]*<\/tool-tip>/gi)) {
    const id = /\bfor="([^"]+)"/.exec(match[1])?.[1];
    if (id)
      counts.set(
          id, match[2] === 'No' ? 0 : Number(match[2].replaceAll(',', '')));
  }
  const days = [];
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const date = /\bdata-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1];
    const level = /\bdata-level="([0-4])"/.exec(tag)?.[1];
    const count = counts.get(/\bid="([^"]+)"/.exec(tag)?.[1]);
    if (date && level !== undefined && count !== undefined)
      days.push({date, level: Number(level), count});
  }
  if (!days.length) throw new Error('Missing calendar');
  days.sort((a, b) => a.date.localeCompare(b.date));
  return days.slice(-93);
}

async function githubDays(login, token) {
  if (!token) {
    const response =
        await fetch(`https://github.com/users/${login}/contributions`, {
          headers: {'Accept-Language': 'en', Accept: 'text/html'},
          signal: AbortSignal.timeout(8000),
        });
    if (!response.ok) throw new Error('GitHub unavailable');
    return parseContributions(await response.text());
  }
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers:
        {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({
      query:
          `query($login: String!) { user(login: $login) { contributionsCollection {
      contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } }
    } } }`,
      variables: {login}
    }),
  });
  if (!response.ok) throw new Error('GitHub unavailable');
  const data = await response.json();
  if (data.errors || !data.data?.user) throw new Error('Missing calendar');
  const levels = [
    'NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE',
    'FOURTH_QUARTILE'
  ];
  return data.data.user.contributionsCollection.contributionCalendar.weeks
      .flatMap(week => week.contributionDays.map(day => ({
                                                   date: day.date,
                                                   count: day.contributionCount,
                                                   level: levels.indexOf(
                                                       day.contributionLevel)
                                                 })))
      .slice(-93);
}

export async function serveContributions(req, res, token) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const login =
      new URL(req.url, 'http://localhost').searchParams.get('login') || '';
  if (req.method !== 'GET' ||
      !/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(login)) {
    res.statusCode = req.method === 'GET' ? 400 : 405;
    return res.end('{}');
  }
  const key = login.toLowerCase();
  const saved = cache.get(key);
  try {
    if (saved && Date.now() - saved.time < 3600000)
      return res.end(JSON.stringify(saved));
    const result = {days: await githubDays(key, token), time: Date.now()};
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(key, result);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.end(JSON.stringify(result));
  } catch {
    if (saved) return res.end(JSON.stringify({...saved, stale: true}));
    res.statusCode = 502;
    return res.end('{}');
  }
}

export default function handler(req, res) {
  return serveContributions(req, res, process.env.GITHUB_CONTRIBUTIONS_TOKEN);
}
