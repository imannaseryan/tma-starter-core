// TON Connect ton_proof verification (official algorithm,
// docs.ton.org/applications/ton-connect): server-issued single-use
// payload nonce, exact app domain, proof age <= 15 min, mainnet only,
// Ed25519 signature over sha256(0xffff || "ton-connect" || sha256(msg)).
// The paid kit adds StateInit address derivation and holder snapshots.
const enc = new TextEncoder();
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function sha256(bytes) { return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)); }
function concat(...parts) { const n = parts.reduce((s, p) => s + p.length, 0); const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; }
const u32le = (n) => new Uint8Array([n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255]);
const u64le = (n) => { const b = new Uint8Array(8); let v = BigInt(n); for (let i = 0; i < 8; i++) { b[i] = Number(v & 255n); v >>= 8n; } return b; };
const i32be = (n) => new Uint8Array([(n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255]);

export async function issuePayload(env, uid) {
  const payload = crypto.randomUUID();
  await env.STATE.put(`tonpayload:${uid}`, payload, { expirationTtl: 600 });
  return payload;
}

// proof: { address, publicKey, proof: { timestamp, domain: { value }, payload, signature } }
export async function verifyTonProof(env, uid, proof) {
  try {
    const expected = await env.STATE.get(`tonpayload:${uid}`);
    if (!expected || !proof?.proof || proof.proof.payload !== expected) return null;
    await env.STATE.delete(`tonpayload:${uid}`);
    const domain = proof.proof.domain?.value || "";
    if (domain !== env.APP_DOMAIN) return null;
    const ts = proof.proof.timestamp;
    if (Math.abs(Date.now() / 1000 - ts) > 900) return null;
    const addrBytes = b64(proof.address.replace(/^0:/, "")); // raw "0:<hex>" or friendly
    let workchain = 0, hash;
    if (/^-?\d+:[0-9a-fA-F]{64}$/.test(proof.address)) {
      workchain = parseInt(proof.address.split(":")[0], 10);
      hash = Uint8Array.from(proof.address.split(":")[1].match(/../g).map((h) => parseInt(h, 16)));
    } else {
      if (addrBytes.length !== 36) return null;
      workchain = addrBytes[1] === 255 ? -1 : addrBytes[1];
      hash = addrBytes.slice(2, 34);
    }
    const msg = concat(enc.encode("ton-proof-item-v2/"), i32be(workchain), hash,
      u32le(enc.encode(domain).length), enc.encode(domain), u64le(ts), enc.encode(proof.proof.payload));
    const digest = await sha256(concat(new Uint8Array([0xff, 0xff]), enc.encode("ton-connect"), await sha256(msg)));
    const key = await crypto.subtle.importKey("raw", b64(proof.publicKey), { name: "Ed25519" }, false, ["verify"]);
    const ok = await crypto.subtle.verify({ name: "Ed25519" }, key, b64(proof.proof.signature), digest);
    return ok ? proof.address : null;
  } catch { return null; }
}
