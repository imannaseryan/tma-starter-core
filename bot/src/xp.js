// Base XP ledger: append-only entries in KV; balance = sum of deltas.
// The paid kit adds tasks/quests, referrals, seasons and anti-farm rules
// on top of this same ledger idea.
export async function awardXp(env, uid, delta, reason) {
  const key = `xp:${uid}`;
  const entries = (await env.STATE.get(key, "json")) || [];
  const balance = entries.reduce((s, e) => s + e.delta, 0) + delta;
  entries.push({ delta, reason, ts: Math.floor(Date.now() / 1000), balance_after: balance });
  await env.STATE.put(key, JSON.stringify(entries));
  return balance;
}
export async function balanceOf(env, uid) {
  const entries = (await env.STATE.get(`xp:${uid}`, "json")) || [];
  return entries.reduce((s, e) => s + e.delta, 0);
}
