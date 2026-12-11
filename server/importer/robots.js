const cache = new Map();
const UA = 'CuisineBot/1.0 (usage personnel)';
export const USER_AGENT = UA;

function parseRobots(text) {
  const groups = [];
  let current = null;
  for (const raw of text.split('\n')) {
    const line = raw.split('#')[0].trim();
    if (!line) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase();
    const val = line.slice(i + 1).trim();
    if (key === 'user-agent') {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(val.toLowerCase());
    } else if (current && (key === 'disallow' || key === 'allow')) {
      current.rules.push({ allow: key === 'allow', path: val });
    }
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && UA.toLowerCase().includes(a)));
  const star = groups.filter((g) => g.agents.includes('*'));
  return (mine.length ? mine : star).flatMap((g) => g.rules);
}

function matches(rulePath, path) {
  if (!rulePath) return false;
  const re = new RegExp(
    '^' + rulePath.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')
  );
  return re.test(path);
}

export async function isAllowed(url) {
  const u = new URL(url);
  let rules = cache.get(u.origin);
  if (!rules) {
    try {
      const res = await fetch(`${u.origin}/robots.txt`, {
        headers: { 'User-Agent': UA },
        signal: AbortSignal.timeout(10000),
      });
      rules = res.ok ? parseRobots(await res.text()) : [];
    } catch {
      rules = [];
    }
    cache.set(u.origin, rules);
  }
  const path = u.pathname + u.search;
  let best = null;
  for (const r of rules) {
    if (matches(r.path, path) && (!best || r.path.length >= best.path.length)) best = r;
  }
  return best ? best.allow : true;
}

export async function getSitemapsFromRobots(origin) {
  try {
    const res = await fetch(`${origin}/robots.txt`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return [];
    return [...(await res.text()).matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  } catch {
    return [];
  }
}
