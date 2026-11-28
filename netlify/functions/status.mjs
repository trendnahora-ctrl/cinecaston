// POST /api/status  { chargeId, device, plan, token }
// Consulta a cobrança na LYNX. Se estiver paga (e com o valor certo),
// devolve o código de ativação daquele aparelho.

import {
  PLANS,
  isDeviceCode,
  chargeToken,
  safeEqual,
  activationCode,
  dayFromDate,
  env,
  json,
  lynx,
} from "../lib/core.mjs";

export default async (req) => {
  if (req.method !== "POST") return json(405, { error: "Use POST" });

  let input;
  try {
    input = await req.json();
  } catch {
    return json(400, { error: "JSON inválido" });
  }

  const chargeId = String(input?.chargeId || "");
  const device = String(input?.device || "").toUpperCase();
  const plan = String(input?.plan || "");
  const token = String(input?.token || "");

  if (!chargeId || !isDeviceCode(device) || !PLANS[plan]) {
    return json(400, { error: "Dados inválidos" });
  }
  // A cobrança só vale para o aparelho e plano que a criaram.
  if (!safeEqual(token, chargeToken(env("TOKEN_SECRET"), chargeId, device, plan))) {
    return json(403, { error: "Cobrança não pertence a este aparelho" });
  }

  try {
    const charge = await lynx(`/pixQrCode/check?id=${encodeURIComponent(chargeId)}`);
    const status = String(charge.status || "PENDING").toUpperCase();

    if (status !== "PAID") return json(200, { status });

    const paid = Number(charge.amount ?? 0);
    if (paid < PLANS[plan].cents) {
      console.error("valor menor que o plano", chargeId, paid);
      return json(200, { status: "UNDERPAID" });
    }

    const day = dayFromDate(charge.paidAt || Date.now());
    const code = activationCode(env("LICENSE_SECRET"), device, plan, day);
    return json(200, { status: "PAID", code });
  } catch (e) {
    console.error("status", e);
    return json(502, { error: "Não foi possível consultar o pagamento agora." });
  }
};

export const config = { path: "/api/status" };
