// ACP client identity + envelope signing for Cloudflare Workers (no deps).
// Mirrors uagents_core: Identity.from_seed(seed, 0), Envelope._digest/sign.
// Cross-verified against uagents_core in acp.test.mjs + verify_with_python.py.

const P = (1n << 256n) - (1n << 32n) - 977n;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [
  0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
  0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n,
];

const mod = (a, m = P) => ((a % m) + m) % m;
function modInv(a, m) {
  let [oldR, r] = [mod(a, m), m];
  let [oldS, s] = [1n, 0n];
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  return mod(oldS, m);
}
function pointAdd([x1, y1], [x2, y2]) {
  if (x1 === null) return [x2, y2];
  if (x2 === null) return [x1, y1];
  if (x1 === x2 && mod(y1 + y2) === 0n) return [null, null];
  const slope = x1 === x2
    ? mod(3n * x1 * x1 * modInv(2n * y1, P))
    : mod((y2 - y1) * modInv(x2 - x1, P));
  const x3 = mod(slope * slope - x1 - x2);
  return [x3, mod(slope * (x1 - x3) - y1)];
}
function pointMul(k, point = G) {
  let result = [null, null];
  let addend = point;
  while (k > 0n) {
    if (k & 1n) result = pointAdd(result, addend);
    addend = pointAdd(addend, addend);
    k >>= 1n;
  }
  return result;
}
const bytesToBigInt = (b) => BigInt("0x" + [...b].map((x) => x.toString(16).padStart(2, "0")).join(""));
const bigIntToBytes = (v, len = 32) => {
  const out = new Uint8Array(len);
  for (let i = len - 1; i >= 0; i--) { out[i] = Number(v & 255n); v >>= 8n; }
  return out;
};
async function sha256(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const buf = new Uint8Array(total);
  let off = 0;
  for (const p of parts) { buf.set(p, off); off += p.length; }
  return new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
}
const enc = new TextEncoder();

// bech32 (BIP-173)
const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
function bech32Polymod(values) {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const b = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((b >> i) & 1) chk ^= GEN[i];
  }
  return chk;
}
function convertBits(data, from, to, pad = true) {
  let acc = 0, bits = 0;
  const out = [];
  for (const v of data) {
    acc = (acc << from) | v; bits += from;
    while (bits >= to) { bits -= to; out.push((acc >> bits) & ((1 << to) - 1)); }
  }
  if (pad && bits > 0) out.push((acc << (to - bits)) & ((1 << to) - 1));
  return out;
}
export function bech32Encode(prefix, bytes) {
  const data = convertBits(bytes, 8, 5);
  const hrp = [...prefix].map((c) => c.charCodeAt(0) >> 5)
    .concat([0], [...prefix].map((c) => c.charCodeAt(0) & 31));
  const polymod = bech32Polymod(hrp.concat(data, [0, 0, 0, 0, 0, 0])) ^ 1;
  const checksum = [0, 1, 2, 3, 4, 5].map((i) => (polymod >> (5 * (5 - i))) & 31);
  return prefix + "1" + data.concat(checksum).map((d) => CHARSET[d]).join("");
}
export function bech32Decode(str) {
  const pos = str.lastIndexOf("1");
  const prefix = str.slice(0, pos);
  const data = [...str.slice(pos + 1)].map((c) => CHARSET.indexOf(c));
  return { prefix, bytes: new Uint8Array(convertBits(data.slice(0, -6), 5, 8, false)) };
}

export async function identityFromSeed(seed, index = 0) {
  const prefixHash = await sha256(enc.encode("agent"), new Uint8Array([index]));
  const seedHash = await sha256(enc.encode(seed));
  const key = await sha256(prefixHash, seedHash);
  const priv = bytesToBigInt(key);
  const [x, y] = pointMul(priv);
  const compressed = new Uint8Array(33);
  compressed[0] = (y & 1n) ? 0x03 : 0x02;
  compressed.set(bigIntToBytes(x), 1);
  return { priv, address: bech32Encode("agent", compressed), pubKeyHex: [...compressed].map((b) => b.toString(16).padStart(2, "0")).join("") };
}

export const CHAT_SCHEMA_DIGEST = "model:2601825997203ee07dbb9ff6e7c71ae7bdaf6a7c8b817361f2f88f4b29c68d0c";
export const ACK_SCHEMA_DIGEST = "model:741eb75692abbeb43c131e364ad939af23f14e8288ba0ec3df130843ef79bd7f";
export const CHAT_PROTOCOL_DIGEST = "proto:30a801ed3a83f9a0ff0a9f1e6fe958cb91da1fc2218b153df7b6cbf87bd33d62";

function signDigest(priv, digest) {
  const z = bytesToBigInt(digest);
  for (;;) {
    const kBytes = crypto.getRandomValues(new Uint8Array(32));
    const k = mod(bytesToBigInt(kBytes), N);
    if (k === 0n) continue;
    const [x] = pointMul(k);
    const r = mod(x, N);
    if (r === 0n) continue;
    let s = mod(modInv(k, N) * (z + r * priv), N);
    if (s === 0n) continue;
    if (s > N / 2n) s = N - s;
    const sig = new Uint8Array(64);
    sig.set(bigIntToBytes(r), 0);
    sig.set(bigIntToBytes(s), 32);
    return bech32Encode("sig", sig);
  }
}

export async function signData(identity, dataBytes) {
  // uagents_core Identity.sign: ECDSA over sha256(data), bech32 "sig"
  return signDigest(identity.priv, await sha256(dataBytes));
}

export async function signDigestHex(identity, digestBytes) {
  return signDigest(identity.priv, digestBytes);
}
export { sha256 as sha256Bytes };

export async function buildChatEnvelope({ identity, target, session, text, startSession }) {
  const payloadJson = JSON.stringify({
    timestamp: new Date().toISOString(),
    msg_id: crypto.randomUUID(),
    content: startSession ? [{ type: "start-session" }] : [{ type: "text", text }],
  });
  const payload = btoa(String.fromCharCode(...enc.encode(payloadJson)));
  const digest = await sha256(
    enc.encode(identity.address), enc.encode(target),
    enc.encode(session), enc.encode(CHAT_SCHEMA_DIGEST), enc.encode(payload),
  );
  return {
    version: 1,
    sender: identity.address,
    target,
    session,
    schema_digest: CHAT_SCHEMA_DIGEST,
    protocol_digest: CHAT_PROTOCOL_DIGEST,
    payload,
    signature: signDigest(identity.priv, digest),
  };
}

export async function verifyEnvelope(env) {
  if (!env.signature) return false;
  const parts = [enc.encode(env.sender), enc.encode(env.target),
    enc.encode(env.session), enc.encode(env.schema_digest)];
  if (env.payload != null) parts.push(enc.encode(env.payload));
  for (const field of ["expires", "nonce"]) {
    if (env[field] != null) {
      const b = new Uint8Array(8);
      new DataView(b.buffer).setBigUint64(0, BigInt(env[field]));
      parts.push(b);
    }
  }
  const digest = await sha256(...parts);
  const { bytes: pub } = bech32Decode(env.sender);
  const { bytes: sig } = bech32Decode(env.signature);
  const r = bytesToBigInt(sig.slice(0, 32));
  const s = bytesToBigInt(sig.slice(32, 64));
  if (r === 0n || r >= N || s === 0n || s >= N) return false;
  // decompress pubkey
  const x = bytesToBigInt(pub.slice(1));
  const ySq = mod(x * x * x + 7n);
  let y = 1n, base = ySq, exp = (P + 1n) / 4n;
  while (exp > 0n) { if (exp & 1n) y = mod(y * base); base = mod(base * base); exp >>= 1n; }
  if ((y & 1n) !== BigInt(pub[0] & 1)) y = P - y;
  const z = bytesToBigInt(digest);
  const w = modInv(s, N);
  const point = pointAdd(pointMul(mod(z * w, N)), pointMul(mod(r * w, N), [x, y]));
  return point[0] !== null && mod(point[0], N) === r;
}

export function decodePayload(env) {
  if (!env.payload) return null;
  return JSON.parse(new TextDecoder().decode(
    Uint8Array.from(atob(env.payload), (c) => c.charCodeAt(0))));
}
