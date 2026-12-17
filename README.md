# TMA Starter Core — free Telegram Mini App + Bot skeleton

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![TON Connect](https://img.shields.io/badge/TON-Connect-0098EA?logo=ton&logoColor=white)](https://docs.ton.org/applications/ton-connect)

A minimal, working starting point for a Telegram Mini App with a bot:
welcome flow, a base XP ledger, daily check-in, and TON wallet
verification with server-checked `ton_proof`. Serverless on Cloudflare
Workers + KV — no VPS, no database bill.

This is the **free core**. It is a real, deployable skeleton — not a
demo with the interesting parts removed. The paid
[TMA Starter Kit](https://blockbazar.com/p/tma-starter-kit) builds
the retention and monetization engine on top of this same foundation
(see [Free core vs. paid kit](#free-core-vs-paid-kit) below).

## What's included

- **Bot skeleton** (`bot/`): `/start`, `/points`, `/help`, webhook with
  secret-header check, one-time `/setup`.
- **Base XP** (`bot/src/xp.js`): append-only ledger in KV; +10 first
  start, +5 daily check-in, +20 wallet verification.
- **TON wallet connect** (`bot/src/ton.js` + Mini App): TON Connect
  with server-issued single-use payload and full `ton_proof`
  signature verification (official algorithm).
- **Mini App** (`mini-app/`): XP balance, daily check-in button,
  wallet connect — authenticated by Telegram `initData` HMAC.

## Repository structure

```
.
├── bot/
│   ├── wrangler.toml          # Worker config (KV binding + APP_DOMAIN)
│   └── src/
│       ├── worker.js          # Routes: webhook, /setup, /api/*, /health
│       ├── xp.js              # Base XP ledger (KV)
│       ├── ton.js             # ton_proof verification
│       └── webappdata.js      # Telegram initData HMAC validation
├── mini-app/
│   ├── index.html             # Mini App UI (XP, check-in, wallet)
│   └── tonconnect-manifest.json
├── LICENSE                    # MIT
└── README.md
```

## Quick start

### 1. Create your bot (BotFather)

1. Open [@BotFather](https://t.me/BotFather) → `/newbot` → pick a name
   and username. Save the bot token.
2. Later (step 5) you will set the Mini App URL via
   `/mybots` → your bot → **Bot Settings → Menu Button / Mini App**.

### 2. Configure Cloudflare

```bash
cd bot
wrangler kv namespace create STATE
```

Put the returned namespace id into `bot/wrangler.toml`
(`REPLACE_WITH_YOUR_KV_ID`) and set `APP_DOMAIN` to the domain that
will host `mini-app/` (it must match the host in
`tonconnect-manifest.json`).

### 3. Set secrets (never commit them)

```bash
wrangler secret put BOT_TOKEN       # token from BotFather
wrangler secret put WEBHOOK_SECRET  # any long random string you invent
```

### 4. Deploy the Worker + set the webhook

```bash
wrangler deploy
```

Then register the webhook (replace the placeholders):

```
https://api.telegram.org/bot<TOKEN>/setWebhook?url=<worker>/webhook&secret_token=<WEBHOOK_SECRET>
```

### 5. Host the Mini App

1. Update `mini-app/tonconnect-manifest.json` with your real domain
   and icon URL.
2. Host the `mini-app/` folder on that domain (Cloudflare Pages works
   well). If the Mini App is not on the same origin as the Worker, set
   the `API` constant in `mini-app/index.html` to your Worker URL.
3. In BotFather, set that URL as the bot's Mini App / menu button.
4. Run the one-time setup (sets bot commands):

```bash
curl -X POST <worker>/setup -H "x-telegram-bot-api-secret-token: <WEBHOOK_SECRET>"
```

Open the bot, send `/start`, then open the Mini App: you should see
your XP balance, a working daily check-in, and TON wallet connect.

## Free core vs. paid kit

| | Starter Core (this repo, free) | TMA Starter Kit (paid) |
|---|---|---|
| Bot + Mini App skeleton | ✅ | ✅ |
| Base XP ledger + daily check-in | ✅ | ✅ |
| TON Connect + `ton_proof` verification | ✅ | ✅ |
| Tasks / quests with server-side verification | — | ✅ |
| Anti-farm referrals (qualification-based crediting) | — | ✅ |
| Seasons with CSV payouts | — | ✅ |
| Telegram Stars miner / shop | — | ✅ |
| Games hub + native-game score API | — | ✅ |
| Holder snapshots + holders room | — | ✅ |
| Join-captcha options | — | ✅ |
| Done-for-you installation tiers | — | ✅ |

👉 Full kit: https://blockbazar.com/p/tma-starter-kit

## License

MIT — use it, fork it, build on it. The paid kit is a separate
commercial licence. No warranty; test with small amounts first.
Inside Telegram, digital goods run on Stars and wallet features on
TON Connect, per Telegram's Bot Terms — this skeleton follows that.
