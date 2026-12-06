export type Redemption = { benefit: "credits" | "day_pass"; pass_expires_at: string | null; remaining_free_exports: number };

export function entitlementLabel(redemptions: Redemption[], now: number): string | null {
  const expires = Math.max(0, ...redemptions.filter((item) => item.benefit === "day_pass").map((item) => Date.parse(item.pass_expires_at ?? "") || 0));
  if (expires > now) {
    const seconds = Math.ceil((expires - now) / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds % 3600 / 60);
    return `Gratis ${hours}j ${String(minutes).padStart(2, "0")}m ${String(seconds % 60).padStart(2, "0")}d`;
  }
  const credits = redemptions.filter((item) => item.benefit === "credits").reduce((sum, item) => sum + item.remaining_free_exports, 0);
  return credits > 0 ? `Gratis ${credits}x tersisa` : null;
}

export function fitInside(sourceWidth: number, sourceHeight: number, width: number, height: number) {
  if (sourceWidth <= 0 || sourceHeight <= 0) throw new Error("Ukuran foto tidak valid.");
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const scaledWidth = sourceWidth * scale;
  const scaledHeight = sourceHeight * scale;
  return { x: (width - scaledWidth) / 2, y: (height - scaledHeight) / 2, width: scaledWidth, height: scaledHeight };
}

export function rotateDimensions(width: number, height: number, quarterTurns: number) {
  return Math.abs(quarterTurns) % 2 === 1 ? { width: height, height: width } : { width, height };
}

export function captureQuarterTurns(angle: number) {
  return ((4 - Math.round(angle / 90) % 4) + 4) % 4;
}

export function scaledPhotoSize(width: number, height: number, maximum: number) {
  if (width <= 0 || height <= 0 || maximum <= 0) throw new Error("Ukuran foto tidak valid.");
  const scale = Math.min(1, maximum / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function frameTreatment(template: string): { border: string; radius: number } {
  const treatments: Record<string, { border: string; radius: number }> = {
    nebula: { border: "double", radius: 20 },
    lunar: { border: "double", radius: 0 },
    aurora: { border: "gradient", radius: 8 },
    cosmic: { border: "ridge", radius: 0 },
    orbit: { border: "dashed", radius: 36 },
    stardust: { border: "dotted", radius: 16 },
    nova: { border: "cut-corner", radius: 0 },
    void: { border: "solid", radius: 0 },
  };
  return treatments[template] ?? treatments.nebula;
}

export async function claimPreparedExport<T extends { granted: boolean }>(prepare: () => Promise<Blob>, claim: () => Promise<T>, publish: (file: Blob) => void): Promise<T> {
  const file = await prepare();
  const result = await claim();
  if (result.granted) publish(file);
  return result;
}

export function safeErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
  return fallback;
}

export function downloadReady(authorized: boolean, fileUrl: string) { return authorized && fileUrl.startsWith("blob:"); }
