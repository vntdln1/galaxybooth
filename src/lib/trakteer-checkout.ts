export function pendingOrderIsActive(expiresAt: string, now: number): boolean {
  const expiry = Date.parse(expiresAt);
  return Number.isFinite(expiry) && expiry > now;
}

export function buildTrakteerPaymentUrl(reference: string): string {
  if (!/^[A-Z0-9]{8}$/.test(reference)) throw new Error("Referensi pembayaran tidak valid.");
  const url = new URL("https://trakteer.id/vnmr0day");
  url.searchParams.set("open", "true");
  url.searchParams.set("quantity", "1");
  url.searchParams.set("supporter_message", `GALAXY-${reference}`);
  return url.toString();
}
