import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Origin": "*",
};

const TRAKTEER_PAGE = "vnmr0day";
const TRAKTEER_QRIS_METHOD = "midtrans-qris";

function json(data: Record<string, unknown>, status = 200) {
  return Response.json(data, { status, headers: corsHeaders });
}

function cookieHeader(response: Response) {
  const rawCookies = typeof response.headers.getSetCookie === "function"
    ? response.headers.getSetCookie()
    : [response.headers.get("set-cookie") ?? ""];
  return rawCookies
    .map((cookie) => cookie.split(";", 1)[0])
    .filter(Boolean)
    .join("; ");
}

async function getTrakteerSession() {
  const response = await fetch(`https://trakteer.id/${TRAKTEER_PAGE}`, {
    signal: AbortSignal.timeout(12_000),
    headers: {
      Accept: "text/html",
      "User-Agent": "GalaxyPhotobooth/1.0 (+https://galaxybooth.vercel.app)",
    },
  });
  const html = await response.text();
  if (!response.ok) throw new Error("Trakteer tidak dapat dihubungi.");

  const csrf = /(?<="csrf-token" content=")(.*?)(?=")/.exec(html)?.[0];
  const cookie = cookieHeader(response);
  if (!csrf || !cookie) throw new Error("Sesi checkout Trakteer tidak dapat dibuat.");
  return { csrf, cookie };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const creatorId = Deno.env.get("TRAKTEER_CREATOR_ID") ?? "";
  const unitId = Deno.env.get("TRAKTEER_UNIT_ID") ?? "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !creatorId || !unitId) {
    return json({ error: "checkout_not_configured" }, 503);
  }

  const accessToken = request.headers.get("Authorization") ?? "";
  const caller = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: accessToken } } });
  const { data: authData, error: authError } = await caller.auth.getUser();
  if (authError || !authData.user) return json({ error: "unauthorized" }, 401);

  let orderId = "";
  try {
    const body = await request.json();
    orderId = typeof body.order_id === "string" ? body.order_id : "";
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return json({ error: "invalid_order" }, 400);

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data: order, error: orderError } = await admin
    .from("galaxy_export_orders")
    .select("id, owner_id, reference_code, status, expires_at")
    .eq("id", orderId)
    .maybeSingle();
  if (orderError) return json({ error: "order_lookup_failed" }, 500);
  if (!order || order.owner_id !== authData.user.id || order.status !== "pending" || new Date(order.expires_at) <= new Date()) {
    return json({ error: "order_unavailable" }, 409);
  }

  console.log("checkout request accepted", { orderId });
  try {
    const { csrf, cookie } = await getTrakteerSession();
    console.log("Trakteer session created");
    const checkoutResponse = await fetch(`https://trakteer.id/pay/midtrans/${TRAKTEER_QRIS_METHOD}`, {
      method: "POST",
      signal: AbortSignal.timeout(12_000),
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Cookie: cookie,
        "User-Agent": "GalaxyPhotobooth/1.0 (+https://galaxybooth.vercel.app)",
        "X-Csrf-Token": csrf,
      },
      body: JSON.stringify({
        creator_id: creatorId,
        display_name: "Galaxy Photobooth",
        form: "create-tip",
        guest_email: "notexist@not.ex.ist",
        is_anonym: "on",
        is_private: "on",
        is_remember_next: "off",
        is_showing_email: "off",
        payment_method: TRAKTEER_QRIS_METHOD,
        quantity: 1,
        support_message: `GALAXY-${order.reference_code}`,
        times: "once",
        unit_id: unitId,
      }),
    });
    const raw = await checkoutResponse.text();
    if (!checkoutResponse.ok) {
      console.error("Trakteer checkout error", checkoutResponse.status, raw.slice(0, 500));
      return json({ error: "checkout_creation_failed" }, 502);
    }
    const payload = JSON.parse(raw) as { checkout_url?: unknown; order_id?: unknown };
    const checkoutUrl = typeof payload.checkout_url === "string"
      ? payload.checkout_url
      : typeof payload.order_id === "string"
        ? `https://trakteer.id/payment-status/${encodeURIComponent(payload.order_id)}`
        : "";
    if (!checkoutUrl.startsWith("https://")) return json({ error: "checkout_response_invalid" }, 502);
    return json({ checkout_url: checkoutUrl });
  } catch (error) {
    console.error("Trakteer checkout failure", error);
    return json({ error: "checkout_creation_failed" }, 502);
  }
});
