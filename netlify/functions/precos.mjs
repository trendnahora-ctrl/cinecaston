// GET /api/precos -> preços atuais dos planos (o app mostra estes valores).
// Para mudar o preço: altere PLANS em netlify/lib/core.mjs.
import { PLANS } from "../lib/core.mjs";

export default async () =>
  new Response(
    JSON.stringify({ annualCents: PLANS.A.cents, lifetimeCents: PLANS.V.cents }),
    {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=300",
        "access-control-allow-origin": "*",
      },
    },
  );

export const config = { path: "/api/precos" };
