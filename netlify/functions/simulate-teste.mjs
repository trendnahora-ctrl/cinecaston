// TEMPORÁRIO - só para testar a ativação automática.
// GET /api/simulate-teste?k=...  -> marca como paga a cobrança de TESTE
// mais recente que ainda está pendente. Só funciona com chave lynx_test_
// e com a senha k (derivada do TOKEN_SECRET). Apagar antes de usar a chave live.

import crypto from "node:crypto";
import { env, json, lynx, safeEqual } from "../lib/core.mjs";

export default async (req) => {
  if (!env("LYNX_API_KEY").startsWith("lynx_test_")) {
    return json(404, { error: "Desativado" });
  }
  const url = new URL(req.url);
  const k = url.searchParams.get("k") || "";
  const expected = crypto.createHmac("sha256", env("TOKEN_SECRET")).update("simulate").digest("hex").slice(0, 24);
  if (!safeEqual(k, expected)) return json(403, { error: "Proibido" });

  try {
    let id = url.searchParams.get("id") || "";
    let list = null;
    if (!id) {
      list = await lynx("/transaction/list");
      const items = Array.isArray(list) ? list : list?.items || list?.data || [];
      const pend = items.find(
        (t) => String(t.kind || "").toLowerCase().includes("pix") && String(t.status || "").toUpperCase() !== "PAID",
      );
      if (!pend) {
        return json(200, { ok: false, msg: "Nenhuma cobrança pendente encontrada", amostra: items.slice(0, 5) });
      }
      id = pend.id;
    }
    const r = await lynx("/pixQrCode/simulate-payment", { method: "POST", body: { id } });
    return json(200, { ok: true, id, resultado: r });
  } catch (e) {
    return json(502, { error: String(e?.message || e) });
  }
};

export const config = { path: "/api/simulate-teste" };
