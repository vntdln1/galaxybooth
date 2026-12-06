import { NextResponse } from "next/server";

const TRAKTEER_PAGE = "vnmr0day";
const TRAKTEER_CREATOR_ID = "kbqg5vgqmxx58nxd";
const TRAKTEER_UNIT_ID = "kbqg5vy6ndx58nxd";
const TRAKTEER_QRIS_METHOD = "midtrans-qris";

function cookieHeader(response: Response) {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  const rawCookies = typeof headers.getSetCookie === "function"
    ? headers.getSetCookie()
    : [response.headers.get("set-cookie") ?? ""];
  return rawCookies.map((cookie) => cookie.split(";", 1)[0]).filter(Boolean).join("; ");
}

async function createCheckout(reference: string) {
  const pageResponse = await fetch(`https://trakteer.id/${TRAKTEER_PAGE}`, {
    cache: "no-store",
    headers: { Accept: "text/html", "User-Agent": "GalaxyPhotobooth/1.0 (+https://galaxybooth.vercel.app)" },
    signal: AbortSignal.timeout(12_000),
  });
  const html = await pageResponse.text();
  const csrf = /(?<="csrf-token" content=")(.*?)(?=")/.exec(html)?.[0];
  const cookie = cookieHeader(pageResponse);
  if (!pageResponse.ok || !csrf || !cookie) {
    throw new Error(`Trakteer checkout bootstrap gagal (status=${pageResponse.status}, csrf=${Boolean(csrf)}, cookie=${Boolean(cookie)}).`);
  }

  const checkoutResponse = await fetch(`https://trakteer.id/pay/midtrans/${TRAKTEER_QRIS_METHOD}`, {
    method: "POST",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Cookie: cookie,
      "User-Agent": "GalaxyPhotobooth/1.0 (+https://galaxybooth.vercel.app)",
      "X-Csrf-Token": csrf,
    },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      creator_id: TRAKTEER_CREATOR_ID,
      display_name: "Galaxy Photobooth",
      form: "create-tip",
      guest_email: "notexist@not.ex.ist",
      is_anonym: "on",
      is_private: "on",
      is_remember_next: "off",
      is_showing_email: "off",
      payment_method: TRAKTEER_QRIS_METHOD,
      quantity: 1,
      support_message: `GALAXY-${reference}`,
      times: "once",
      unit_id: TRAKTEER_UNIT_ID,
    }),
  });
  const raw = await checkoutResponse.text();
  if (!checkoutResponse.ok) throw new Error("Trakteer menolak pembuatan checkout.");
  const payload = JSON.parse(raw) as { checkout_url?: unknown; order_id?: unknown };
  const checkoutUrl = typeof payload.checkout_url === "string"
    ? payload.checkout_url
    : typeof payload.order_id === "string"
      ? `https://trakteer.id/payment-status/${encodeURIComponent(payload.order_id)}`
      : "";
  if (!checkoutUrl.startsWith("https://")) throw new Error("Respons checkout Trakteer tidak valid.");
  return checkoutUrl;
}

export async function POST(request: Request) {
  try {
    const { order_id: orderId, access_token: accessToken } = await request.json() as { order_id?: unknown; access_token?: unknown };
    if (typeof orderId !== "string" || !/^[0-9a-f-]{36}$/i.test(orderId) || typeof accessToken !== "string") {
      return NextResponse.json({ error: "invalid_order" }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) return NextResponse.json({ error: "payment_not_configured" }, { status: 503 });

    const orderResponse = await fetch(`${supabaseUrl}/rest/v1/galaxy_export_orders?id=eq.${encodeURIComponent(orderId)}&status=eq.pending&select=reference_code,expires_at`, {
      cache: "no-store",
      headers: { apikey: supabaseKey, Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8_000),
    });
    const orders = await orderResponse.json() as Array<{ reference_code?: unknown; expires_at?: unknown }>;
    const order = orders[0];
    if (!orderResponse.ok || typeof order?.reference_code !== "string" || new Date(String(order.expires_at)) <= new Date()) {
      return NextResponse.json({ error: "order_unavailable" }, { status: 409 });
    }

    const checkoutUrl = await createCheckout(order.reference_code);
    return NextResponse.json({ checkout_url: checkoutUrl });
  } catch (error) {
    console.error("Trakteer checkout route failed", error);
    return NextResponse.json({ error: "checkout_creation_failed" }, { status: 502 });
  }
}
