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

export function downloadReady(authorized: boolean, fileUrl: string) { return authorized && fileUrl.startsWith("blob:"); }
