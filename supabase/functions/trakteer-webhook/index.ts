import { createClient } from "npm:@supabase/supabase-js@2";

const codePattern = /GALAXY-([A-Z0-9]{8})/i;

Deno.serve(async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "method_not_allowed" }, { status: 405 });
  }

  const webhookToken = Deno.env.get("TRAKTEER_WEBHOOK_TOKEN");
  if (!webhookToken) {
    return Response.json({ error: "webhook_not_configured" }, { status: 503 });
  }

  if (request.headers.get("x-webhook-token") !== webhookToken) {
    return Response.json({ error: "invalid_webhook_token" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  const transactionId = typeof payload.transaction_id === "string" ? payload.transaction_id : null;
  const price = Number(payload.price ?? 0);
  const message = typeof payload.supporter_message === "string" ? payload.supporter_message : "";
  const reference = message.match(codePattern)?.[1]?.toUpperCase();

  const { error: eventError } = await admin.from("galaxy_payment_events").upsert(
    {
      provider: "trakteer",
      provider_event_id: transactionId,
      payload,
      processed_at: new Date().toISOString(),
    },
    { onConflict: "provider_event_id" },
  );
  if (eventError) return Response.json({ error: "event_store_failed" }, { status: 500 });

  if (payload.type !== "tip" || price < 5000 || !reference) {
    return Response.json({ ok: true, action: "ignored" });
  }

  const { data: order, error: orderError } = await admin
    .from("galaxy_export_orders")
    .select("id, status")
    .eq("reference_code", reference)
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (orderError) return Response.json({ error: "order_lookup_failed" }, { status: 500 });
  if (!order) return Response.json({ ok: true, action: "no_matching_order" });

  const { error: updateError } = await admin
    .from("galaxy_export_orders")
    .update({ status: "paid", paid_at: new Date().toISOString(), payment_reference: transactionId })
    .eq("id", order.id);
  if (updateError) return Response.json({ error: "order_update_failed" }, { status: 500 });

  return Response.json({ ok: true, action: "export_unlocked", order_id: order.id });
});
