export function buildTrakteerPaymentUrl(reference: string): string {
  if (!/^[A-Z0-9]{8}$/.test(reference)) throw new Error("Referensi pembayaran tidak valid.");
  const url = new URL("https://trakteer.id/vnmr0day");
  url.searchParams.set("open", "1");
  url.searchParams.set("quantity", "1");
  url.searchParams.set("supporter_message", `GALAXY-${reference}`);
  return url.toString();
}
