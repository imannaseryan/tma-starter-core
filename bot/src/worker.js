// Starter Core — free Telegram bot + Mini App skeleton (Cloudflare Worker).
// Routes:
//   POST /webhook            Telegram webhook (secret header required)
//   POST /setup              one-time: setMyCommands + menu button
//   POST /api/me             Mini App: profile + XP balance (initData auth)
//   POST /api/checkin        Mini App: daily check-in (+5 XP, once/day)
//   POST /api/ton-proof-payload | /api/ton-verify   TON wallet verify (+20 XP once)
//   GET  /health
import { awardXp, balanceOf } from "./xp.js";
import { validateInitData } from "./webappdata.js";
import { issuePayload, verifyTonProof } from "./ton.js";

const XP_FIRST_START = 10, XP_DAILY = 5, XP_WALLET = 20;

async function tg(env, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return r.json();
}
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

async function profile(env, uid) {
  const key = `user:${uid}`;
  let u = await env.STATE.get(key, "json");
  if (!u) { u = { uid, wallet: null, lastCheckin: 0, welcomed: false }; await env.STATE.put(key, JSON.stringify(u)); }
  return u;
}
async function saveProfile(env, u) { await env.STATE.put(`user:${u.uid}`, JSON.stringify(u)); }

async function handleUpdate(env, upd) {
  const msg = upd.message; if (!msg || !msg.from) return;
  const uid = msg.from.id, chat = msg.chat.id, text = (msg.text || "").trim();
  const u = await profile(env, uid);
  if (text.startsWith("/start")) {
    if (!u.welcomed) { u.welcomed = true; await saveProfile(env, u); await awardXp(env, uid, XP_FIRST_START, "first_start"); }
    await tg(env, "sendMessage", { chat_id: chat, text:
      `Welcome! You have ${await balanceOf(env, uid)} XP.\nOpen the Mini App to check in daily (+${XP_DAILY} XP) and verify your TON wallet (+${XP_WALLET} XP).\n/points — your balance · /help — commands` });
  } else if (text.startsWith("/points")) {
    await tg(env, "sendMessage", { chat_id: chat, text: `⭐ ${await balanceOf(env, uid)} XP${u.wallet ? `\nWallet: ${u.wallet.slice(0, 6)}…${u.wallet.slice(-4)}` : "\nNo wallet verified yet — open the Mini App."}` });
  } else if (text.startsWith("/help")) {
    await tg(env, "sendMessage", { chat_id: chat, text: "/start — welcome\n/points — XP balance\nOpen the Mini App for daily check-in and wallet verification." });
  }
}

async function apiAuth(env, req) {
  const body = await req.json().catch(() => ({}));
  const user = await validateInitData(env.BOT_TOKEN, body.initData || "");
  return { body, user };
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/health") return json({ ok: true });
    if (url.pathname === "/webhook" && req.method === "POST") {
      if (req.headers.get("x-telegram-bot-api-secret-token") !== env.WEBHOOK_SECRET) return json({ ok: false }, 403);
      await handleUpdate(env, await req.json().catch(() => ({})));
      return json({ ok: true });
    }
    if (url.pathname === "/setup" && req.method === "POST") {
      if (req.headers.get("x-telegram-bot-api-secret-token") !== env.WEBHOOK_SECRET) return json({ ok: false }, 403);
      await tg(env, "setMyCommands", { commands: [
        { command: "start", description: "Welcome" }, { command: "points", description: "XP balance" }, { command: "help", description: "Commands" } ] });
      return json({ ok: true });
    }
    if (url.pathname.startsWith("/api/")) {
      const { body, user } = await apiAuth(env, req);
      if (!user) return json({ ok: false, error: "bad_init_data" }, 401);
      const u = await profile(env, user.id);
      if (url.pathname === "/api/me") return json({ ok: true, xp: await balanceOf(env, user.id), wallet: u.wallet });
      if (url.pathname === "/api/checkin") {
        const today = new Date().toISOString().slice(0, 10);
        if (u.lastCheckin === today) return json({ ok: true, xp: await balanceOf(env, user.id), already: true });
        u.lastCheckin = today; await saveProfile(env, u);
        return json({ ok: true, xp: await awardXp(env, user.id, XP_DAILY, "daily_checkin") });
      }
      if (url.pathname === "/api/ton-proof-payload") return json({ ok: true, payload: await issuePayload(env, user.id) });
      if (url.pathname === "/api/ton-verify") {
        const addr = await verifyTonProof(env, user.id, body.proof || {});
        if (!addr) return json({ ok: false, error: "proof_invalid" }, 400);
        const first = !u.wallet; u.wallet = addr; await saveProfile(env, u);
        return json({ ok: true, wallet: addr, xp: first ? await awardXp(env, user.id, XP_WALLET, "wallet_verified") : await balanceOf(env, user.id) });
      }
    }
    return json({ ok: false, error: "not_found" }, 404);
  },
};
