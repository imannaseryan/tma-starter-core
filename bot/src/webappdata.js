// Telegram Mini App initData validation (official algorithm):
// secret = HMAC_SHA256("WebAppData", botToken); check hash over the
// sorted data-check-string. The `signature` field (Ed25519, third-party
// validation) is excluded from the HMAC check string.
const enc = new TextEncoder();
async function hmac(keyBytes, msg) {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function validateInitData(botToken, initData) {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash"); if (!hash) return null;
    params.delete("hash"); params.delete("signature");
    const check = [...params.entries()].sort(([a], [b]) => a < b ? -1 : 1)
      .map(([k, v]) => `${k}=${v}`).join("\n");
    const secret = await hmac(enc.encode("WebAppData"), botToken);
    if (hex(await hmac(secret, check)) !== hash) return null;
    const authDate = parseInt(params.get("auth_date") || "0", 10);
    if (Math.abs(Date.now() / 1000 - authDate) > 86400) return null;
    return JSON.parse(params.get("user") || "null");
  } catch { return null; }
}
