// POST /api/checkout  { device: "7FZX9CKN", plan: "A" | "V" }
// Cria uma cobrança Pix exclusiva na LYNX e devolve o copia e cola.

import { PLANS, isDeviceCode, chargeToken, env, json, lynx } from "../lib/core.mjs";

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "Use POST" });

  let input;
  try {
    input = await req.json();
  } catch {
    return json(400, { error: "JSON inválido" });
  }

  const device = String(input?.device || "").toUpperCase();
  const plan = String(input?.plan || "");
  if (!isDeviceCode(device)) return json(400, { error: "Código do aparelho inválido" });
  if (!PLANS[plan]) return json(400, { error: "Plano inválido" });

  try {
    const charge = await lynx("/pixQrCode/create", {
      method: "POST",
      body: {
        amountCents: PLANS[plan].cents,
        description: PLANS[plan].label,
        expiresIn: 1800, // 30 minutos
        metadata: { app: "cinecaston", device, plan },
      },
    });

    return json(200, {
      chargeId: charge.id,
      brCode: charge.brCode,
      amountCents: charge.amount ?? PLANS[plan].cents,
      expiresAt: charge.expiresAt,
      devMode: !!charge.devMode,
      token: chargeToken(env("TOKEN_SECRET"), charge.id, device, plan),
    });
  } catch (e) {
    console.error("checkout", e);
    return json(502, { error: "Não foi possível gerar o Pix agora. Tente de novo em instantes." });
  }
};

export const config = { path: "/api/checkout" };
