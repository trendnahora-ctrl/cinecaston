// Núcleo do servidor do CineCastOn (pagamento + ativação).
// Segredos ficam nas variáveis de ambiente do Netlify, nunca no código:
//   LYNX_API_KEY    -> chave da API LYNX (lynx_test_... ou lynx_live_...)
//   LICENSE_SECRET  -> mesmo segredo usado pelo app para conferir códigos
//   TOKEN_SECRET    -> segredo para assinar as cobranças criadas

import crypto from "node:crypto";

export const LYNX_BASE = process.env.LYNX_BASE || "https://lynxpix.cc/api/v1";

export const PLANS = {
  A: { cents: 3500, label: "CineCastOn - Plano 1 ano" },
  V: { cents: 10000, label: "CineCastOn - Plano Vitalicio" },
};

const ALPH = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const EPOCH = Date.UTC(2026, 0, 1);

export function isDeviceCode(s) {
  return typeof s === "string" && s.length === 8 && [...s].every((c) => ALPH.includes(c));
}

function b32(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  const bits = bytes.length * 8;
  const chars = Math.ceil(bits / 5);
  n <<= BigInt(chars * 5 - bits);
  let s = "";
  for (let i = chars - 1; i >= 0; i--) s += ALPH[Number((n >> BigInt(i * 5)) & 31n)];
  return s;
}

/** Mesmo algoritmo do app (lib/core/license.dart) e do gerador do PC. */
export function activationCode(secretHex, device, plan, day) {
  const mac = crypto
    .createHmac("sha256", Buffer.from(secretHex, "hex"))
    .update(`${device}|${plan}|${day}`)
    .digest()
    .subarray(0, 5);
  return b32([plan.charCodeAt(0), (day >> 8) & 255, day & 255, ...mac]);
}

export function dayFromDate(date) {
  const d = new Date(date);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.floor((midnight - EPOCH) / 86400000);
}

/** Assina (cobrança, aparelho, plano) para ninguém trocar o aparelho depois. */
export function chargeToken(secret, chargeId, device, plan) {
  return crypto.createHmac("sha256", secret).update(`${chargeId}|${device}|${plan}`).digest("hex");
}

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function env(name) {
  const v = process.env[name];
  if (!v) throw new Error(`Variável ${name} não configurada no Netlify`);
  return v;
}

export async function lynx(path, { method = "GET", body } = {}, fetchImpl = fetch) {
  const res = await fetchImpl(`${LYNX_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env("LYNX_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    /* resposta sem JSON */
  }
  if (!res.ok || !payload || payload.error) {
    const msg = payload?.error?.message || payload?.error || `HTTP ${res.status}`;
    throw new Error(`LYNX: ${typeof msg === "string" ? msg : JSON.stringify(msg)}`);
  }
  return payload.data;
}
